'use strict';
// Interfeys: kiritish, yon panel, menyular, asosiy tsikl
TB.UI = (function () {
  const T = TB.TILE;
  const $ = (s) => document.querySelector(s);
  const E = TB.E;

  let S = null;
  let canvas, g, mini, mg;
  const cam = { x: 0, y: 0 };
  const ui = {
    selected: new Set(), placing: null, attackMove: false, drag: null, hoverId: 0, marker: null,
    mouse: { x: -1, y: -1, inside: false }, groups: {}, tab: 'building',
  };
  let settings = TB.Storage.settings();
  let pixCanvas = null, pixCtx = null, farCtx = null;
  // Uzoq zoom (0.5x, 0.25x): dunyo katta yordamchi canvasga emas, to'g'ridan-to'g'ri asosiy canvasga
  // 1/D masshtabda chiziladi. Renderer o'zi setTransform qiladi, shuning uchun kontekst o'ralib,
  // har bir transformatsiya 1/D ga ko'paytiriladi (xotira va GPU uchun tejamkor, telefonda ham).
  function scaledCtx(real, D) {
    const fake = { get width() { return real.canvas.width * D; }, get height() { return real.canvas.height * D; } };
    const fns = new Map();
    const ctx = new Proxy(real, {
      get(t, k) {
        if (k === 'canvas') return fake;
        if (k === 'setTransform') return (a, b, c, d, e, f) => t.setTransform(a / D, b / D, c / D, d / D, e / D, f / D);
        const v = t[k];
        if (typeof v !== 'function') return v;
        let f = fns.get(k); if (!f) { f = v.bind(t); fns.set(k, f); }
        return f;
      },
      set(t, k, v) { t[k] = k === 'imageSmoothingEnabled' ? true : v; return true; },
    });
    ctx.D = D;
    return ctx;
  }
  let paused = false, lastFrame = 0, acc = 0, realTime = 0, autosaveT = 60, uiT = 0, miniT = 0;
  // FPS ko'rsatkichi: har 0.5 s da bir o'lchov; oxirgi 10 s ichidagi eng past qiymat ko'rsatiladi
  let fpsBox = null, fpsAcc = 0, fpsN = 0, fpsSamples = [];
  function fpsReset() { fpsAcc = 0; fpsN = 0; fpsSamples = []; }
  function fpsTick(d) {
    if (d <= 0 || d > 1) return; // tab yashirin bo'lgan paytdagi katta sakrashlarni o'tkazib yuboramiz
    fpsAcc += d; fpsN++;
    if (fpsAcc < 0.5) return;
    fpsSamples.push(fpsN / fpsAcc);
    if (fpsSamples.length > 20) fpsSamples.shift();
    fpsAcc = 0; fpsN = 0;
    const last = fpsSamples.slice(-2);
    const cur = last.reduce((a, b) => a + b, 0) / last.length;
    const low = Math.min(...fpsSamples);
    fpsBox.textContent = `FPS: ${Math.round(cur)} · eng past: ${Math.round(low)}`;
  }
  // Piksel kursorlar (hujum nishoni va tanlash qo'li)
  const CUR_ATK = 'url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAaCAYAAACpSkzOAAAAsklEQVR4nN2WMQ7DIAxFP1WGKL1OxxygY46aMQfI2Ou0yuZOX6q+5JigCNS8FQw8WxgSAoa+t2gOAHy2Le2N33IWOQP3FDR5Px9ZC92XFwDfrJ2RmqR53c09sWk0wDerb5RrwpNH42pWzagrrYkH43/MDKhpdDSg1LidEXNL1IA11XuicUo7o6gGXi/TODWsZnR4I5tGi+pxykaldMw5b3DUyyKa97oLv0fKdf4Myt/9677rnG+sSx5jpwAAAABJRU5ErkJggg==) 13 13, crosshair';
  const CUR_SEL = 'url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAgCAYAAAAIXrg4AAAAuUlEQVR4nM3Wuw3CMBSF4T8olROJMhI7sETESIzBTBmBhikokSCtqY4CpsgDX9uncmQrvp8fknGt8651HqPsrH78M4GVxFxQq/G6DwA0Xe8BxudYxZggnUCJLUkveNzOQDxJeoESS5JPoPwryS9QtkrKEShrJeUJlKWScgT74wWApuuDnvD7O/kEh9MVmNZYa64Uc5MrvSQ+TgMwVRj2SyJhOTc5rDxW0u3BXOVb98JesHTg3Ls1m+ANqXB5skHt+0MAAAAASUVORK5CYII=) 0 0, pointer';
  const keys = {};
  let pan = null; // sichqoncha bilan kamera: { kind: 'grab' | 'right', ... }
  const winMouse = { x: -1, y: -1, inside: false };
  let edgeT = 0; // chetda turgan vaqt (tezlashish uchun)
  const buttons = {};
  const TABS = {
    building: TB.BUILD_ORDER,
    defense: TB.DEFENSE_ORDER,
    // Tab ichida tartib texnologiya bosqichi bo'yicha
    infantry: ['rifle', 'engineer', 'rocket', 'grenad', 'sniper', 'shadow', 'guard', 'medic'],
    vehicle: ['harvester', 'scout', 'ltank', 'mcv', 'arty', 'htank', 'laser', 'flame', 'cryo', 'rtruck'],
    airsea: ['gunboat', 'destroyer', 'heli', 'cruiser', 'sub', 'jet', 'bomber', 'drone'],
  };
  // Umumiy belgilar (piksel piktogrammalar): '#' asosiy rang, '+' soya
  const PICTO = {
    building: '................/..........##..../..........##..../......#...##..../.....###..##..../....#####.##..../...#######.#..../..#########...../.###########..../..#########...../..##++#++##...../..##++#++##...../..#########...../..###++####...../..###++####...../................',
    defense: '................/..############../..#++++++++++#../..#+########+#../..#+########+#../..#+########+#../..#+########+#../..#+########+#../...#+######+#.../...#+######+#.../....#+####+#..../.....#+##+#...../......#++#....../.......##......./................/................',
    infantry: '................/......####....../.....######...../....########..../......####....../......####.....#/.....######...#./....########.#../....#.####.##.../....#.####.#..../......####....../......#..#....../......#..#....../.....##..##...../................/................',
    vehicle: '................/................/................/......#####...../.....#######..../.....##########./....#######...../..#############./.###############/.#+#+#+#+#+#+#+#/..#############./...###########../................/................/................/................',
    airsea: '.......#......../.......#......../......###......./......###......./...#########..../.#############../......###......./......###......./.....#####....../................/................/..##....##....##/.#..#..#..#..#../#....##....##.../................/................',
    stop: '................/................/....########..../...##########.../..############../..############../..############../..############../..############../..############../..############../..############../...##########.../....########..../................/................',
    amove: '................/.......##......./.......##......./....########..../...##..##..##.../..##...##...##../..#....##....#../#####.####.#####/#####.####.#####/..#....##....#../..##...##...##../...##..##..##.../....########..../.......##......./.......##......./................',
    repair: '................/...........###../..........##..../.........##..#../.........##.##../........######../.......#####..../......###......./.....###......../....###........./...###........../..###.........../.###............/.##............./................/................',
    sell: '................/.......##......./.....######...../....##.##.##..../....##.##......./....##.##......./.....######...../.......##.##..../.......##.##..../....##.##.##..../.....######...../.......##......./................/................/................/................',
    primary: '................/.......##......./.......##......./......####....../......####....../##############../.############.../...########...../....######....../....######....../...###..###...../...##....##...../..##......##..../................/................/................',
    deploy: '................/.......##......./.......##......./.......##......./.....######...../......####....../.......##......./................/..############../..#..........#../..#.########.#../..#.########.#../..#..........#../..############../................/................',
    evac: '................/..#########...../..#.......#...../..#.......#...../..#.......#..#../..#.......#..##./..#...########../..#...#########./..#...########../..#.......#..##./..#.......#..#../..#.......#...../..#########...../................/................/................',
  };
  // Belgini 16x16 piksel kanvasga chizadi (CSS uni qirrali kattalashtiradi)
  // ink-art: ikonkalar qog'oz ustida o'qiladigan grafit rangda (klassik ko'rinish o'zgarmaydi)
  function picto(name, col = TB.STYLE_I ? '#1e2022' : '#e6e2c8', shade = TB.STYLE_I ? '#6b6e70' : '#8c9678') {
    const rows = PICTO[name].split('/');
    const c = document.createElement('canvas'); c.width = 16; c.height = 16; c.className = 'picto';
    const g = c.getContext('2d');
    rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const ch = row[x]; if (ch === '.') continue; g.fillStyle = ch === '+' ? shade : col; g.fillRect(x, y, 1, 1); } });
    return c;
  }
  // Tablar nom o'rniga umumiy belgi bilan: tezkor tugma harfi
  const TAB_KEYS = { building: 'Q', defense: 'T', infantry: 'W', vehicle: 'E', airsea: 'R' };
  const smallIcons = {};
  function smallIcon(kind) {
    if (!smallIcons[kind]) smallIcons[kind] = TB.R.icon(kind, 0);
    const c = document.createElement('canvas'); c.width = 64; c.height = 48;
    c.getContext('2d').drawImage(smallIcons[kind], 0, 0);
    return c;
  }

  // ---------- Yordamchilar ----------
  // Kamera izometrik ekran fazosida ishlaydi; zoom — masshtab
  let zoom = 1;
  // Grafika: piksel-art (o'lchovda eng yuqori FPS). Dunyo TB.R.PSC (1) masshtabida yordamchi canvasga
  // tayyor sprite'lar bilan chiziladi. 1x va 2x da butun songa qirrali kattalashtiriladi,
  // 0.5x va 0.25x da esa kattaroq canvasga chizilib, silliq kichraytiriladi (uzoqdan umumiy ko'rinish).
  // Zoom doim 1x (Akmal, 2026-12-23): boshqa darajalar olib tashlandi
  const ZOOMS = [1];
  const snapZoom = (z) => ZOOMS.reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a));
  const VW = () => canvas.width / zoom, VH = () => canvas.height / zoom;
  function onScreen(x, y, m = 0) {
    const [sx, sy] = TB.Iso.toScreen(x, y);
    return sx >= cam.x - m && sy >= cam.y - m && sx <= cam.x + VW() + m && sy <= cam.y + VH() + m;
  }
  function clampCam() {
    // Kamera xaritaning ekrandagi to'rtburchagidan chiqmaydi (romb xaritada tepada biroz zaxira)
    const R = TB.R.miniRect(S), top = S.shape === 'rect' ? 0 : 80;
    const minX = R.x0, maxX = R.x1 - VW();
    const minY = R.y0 - top, maxY = R.y1 - VH();
    cam.x = maxX < minX ? (minX + maxX) / 2 : TB.U.clamp(cam.x, minX, maxX);
    cam.y = maxY < minY ? (minY + maxY) / 2 : TB.U.clamp(cam.y, minY, maxY);
  }
  function centerOn(x, y) {
    const [sx, sy] = TB.Iso.toScreen(x, y);
    cam.x = sx - VW() / 2; cam.y = sy - VH() / 2; clampCam();
  }
  // Kanvas pikseli -> dunyo koordinatasi
  function toWorld(mx, my) {
    const sx = mx / zoom + cam.x, sy = my / zoom + cam.y;
    // ?relief=1: bosilgan nuqta ko'rinadigan yuzaga (tepa yoki devor) tegishli
    if (TB.RELIEF && S && S.height && TB.Lift) {
      const sf = TB.Lift.surfaceAt(sx, sy, S.W, S.H, TB.TILE, (i) => TB.reliefH(S, i), -240, 48);
      if (sf.idx >= 0) return TB.Iso.toWorld(sx, sy + sf.z);
    }
    return TB.Iso.toWorld(sx, sy);
  }
  // Dunyo -> kanvas pikseli
  function toCanvas(wx, wy, z = 0) { const [sx, sy] = TB.Iso.toScreen(wx, wy, z); return [(sx - cam.x) * zoom, (sy - cam.y) * zoom]; }

  function notify(text, cls = '') {
    const n = $('#notify');
    const d = document.createElement('div');
    d.className = 'note ' + cls;
    d.textContent = text;
    n.appendChild(d);
    while (n.children.length > 5) n.removeChild(n.firstChild);
    setTimeout(() => d.classList.add('fade'), 3500);
    setTimeout(() => d.remove(), 4300);
  }

  // Kanvas koordinatasi bo'yicha ob'ektni topish (balandlikni hisobga olib)
  function pick(mx, my) {
    let best = null, bd = 1e9;
    for (const e of S.entities) {
      if (e.dead || e.t !== 'u' || !E.visibleToPlayer(S, e)) continue;
      const d = TB.UNITS[e.kind];
      const lf = TB.liftOf ? TB.liftOf(e.x, e.y) : 0;
      const [cx, cy] = toCanvas(e.x, e.y, (d.air ? TB.alt(d, e) + 4 : d.infantry ? 9 : 7) + lf);
      const r = (d.infantry ? 11 : d.radius * 1.4 + 4) * zoom;
      const dist = Math.hypot((mx - cx) * 0.8, my - cy);
      if (dist < r && dist < bd) { bd = dist; best = e; }
    }
    if (best) return best;
    let bestB = null, bestD = -1e9;
    for (const e of S.entities) {
      if (e.dead || e.t !== 'b' || !E.visibleToPlayer(S, e)) continue;
      const h = TB.R.B_HEIGHT[e.kind] * 0.75;
      for (const z of [0, h * 0.5, h]) {
        const lb = TB.liftOf ? TB.liftOf((e.tx + e.w / 2) * T, (e.ty + e.h / 2) * T) : 0;
        const [wx, wy] = TB.Iso.toWorld(mx / zoom + cam.x, my / zoom + cam.y + z + lb);
        if (wx >= e.tx * T && wx < (e.tx + e.w) * T && wy >= e.ty * T && wy < (e.ty + e.h) * T) {
          if (e.x + e.y > bestD) { bestD = e.x + e.y; bestB = e; }
          break;
        }
      }
    }
    return bestB;
  }

  function selectedEntities() {
    const out = [];
    for (const id of ui.selected) {
      const e = S.byId.get(id);
      if (e && !e.dead) out.push(e); else ui.selected.delete(id);
    }
    return out;
  }
  function ownUnitsSelected() { return selectedEntities().filter((e) => e.t === 'u' && e.owner === 0); }

  // ---------- Buyruqlar ----------
  function formation(units, wx, wy) {
    const n = units.length;
    const cols = Math.ceil(Math.sqrt(n));
    const sp = T * 0.9;
    // Birliklarni maqsadga nisbatan tartiblash
    const sorted = units.slice().sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy));
    return sorted.map((u, i) => {
      const cx = (i % cols) - (cols - 1) / 2, cy = Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2;
      return [u, wx + cx * sp, wy + cy * sp];
    });
  }

  function command(wx, wy, attackMove, target) {
    const units = ownUnitsSelected();
    if (target === undefined) { const [cmx, cmy] = toCanvas(wx, wy); target = pick(cmx, cmy); }
    if (!units.length) {
      // Bino tanlangan bo'lsa: yig'ilish nuqtasi
      const bs = selectedEntities().filter((e) => e.t === 'b' && e.owner === 0 && TB.BUILDINGS[e.kind].produces);
      if (bs.length) {
        for (const b of bs) b.rally = { x: wx, y: wy };
        ui.marker = { x: wx, y: wy, t: realTime, color: '#7dff7d' };
        TB.Audio.play('move');
      }
      return;
    }
    // Köprik: oddiy buyruqda ustidan yuriladi, Ctrl bilan buziladi
    if (target && target.kind === 'bridge') {
      if (attackMove) {
        for (const u of units) if (TB.UNITS[u.kind].weapon) E.orderAttack(S, u, target);
        ui.marker = { x: target.x, y: target.y, t: realTime, color: '#ff5050' };
        TB.Audio.play('attack');
        return;
      }
      target = null;
    }
    if (target && target.t === 'b') {
      const engs = units.filter((u) => TB.UNITS[u.kind].engineer);
      const inf = units.filter((u) => TB.UNITS[u.kind].infantry && TB.UNITS[u.kind].weapon && !TB.UNITS[u.kind].big);
      const maxHp = TB.BUILDINGS[target.kind].hp;
      // Piyoda — neytral yoki o'z binosiga kiradi
      if (target.kind === 'house' && (target.owner === 2 || target.owner === 0) && inf.length) {
        for (const u of inf) E.orderEnter(S, u, target);
        const others = units.filter((u) => !inf.includes(u));
        for (const [u, x, y] of formation(others, target.x, target.y + T * 2)) E.orderMove(S, u, x, y);
        ui.marker = { x: target.x, y: target.y, t: realTime, color: '#7dd0ff' };
        TB.Audio.play('move');
        return;
      }
      // Muhandis — dushman binosini egallaydi yoki o'zinikini ta'mirlaydi
      // Neytral Ustaxona ham egallanadi
      if (engs.length && target.kind !== 'house' && (E.isEnemy(target.owner, 0) || (target.owner === 2 && target.kind === 'workshop') || (target.owner === 0 && target.hp < maxHp))) {
        for (const u of engs) E.orderEnter(S, u, target);
        for (const u of units) if (!engs.includes(u)) { if (E.isEnemy(target.owner, 0)) E.orderAttack(S, u, target); }
        ui.marker = { x: target.x, y: target.y, t: realTime, color: '#ffe050' };
        TB.Audio.play('attack');
        return;
      }
    }
    if (target && E.isEnemy(target.owner, 0)) {
      for (const u of units) E.orderAttack(S, u, target);
      ui.marker = { x: target.x, y: target.y, t: realTime, color: '#ff5050' };
      TB.Audio.play('attack');
      return;
    }
    const harv = units.filter((u) => u.kind === 'harvester');
    let rest = units.filter((u) => u.kind !== 'harvester');
    const tx = Math.floor(wx / T), ty = Math.floor(wy / T);
    const ti = ty * S.W + tx;
    if (harv.length && target && target.t === 'b' && target.kind === 'refinery' && target.owner === 0) {
      for (const h of harv) E.orderReturn(S, h, target);
    } else if (harv.length && S.ore[ti] > 0 && S.explored[ti]) {
      for (const h of harv) E.orderHarvest(S, h, ti);
    } else rest = units;
    if (rest.length) {
      for (const [u, x, y] of formation(rest, wx, wy)) E.orderMove(S, u, x, y, attackMove);
    }
    ui.marker = { x: wx, y: wy, t: realTime, color: attackMove ? '#ffb050' : '#7dff7d' };
    TB.Audio.play(attackMove ? 'attack' : 'move');
  }

  function tryPlace() {
    const d = TB.BUILDINGS[ui.placing];
    const [mwx, mwy] = toWorld(ui.mouse.x, ui.mouse.y);
    const tx = Math.floor(mwx / T - d.w / 2 + 0.5), ty = Math.floor(mwy / T - d.h / 2 + 0.5);
    const b = E.place(S, 0, tx, ty, E.catOf(ui.placing));
    if (b) { ui.placing = null; }
    else { TB.Audio.play('error'); notify("Bu yerga qurib bölmaydi", 'warn'); }
  }

  function deploySelected() {
    for (const u of ownUnitsSelected()) {
      if (u.kind !== 'mcv') continue;
      if (E.deploy(S, u)) notify("Ştab joylaştirildi");
      else { notify("Joy yetarli emas", 'warn'); TB.Audio.play('error'); }
    }
  }

  // ---------- Sensorli ekran (telefon, planshet) ----------
  // Bir barmoq: bosish = tanlash / yurish / hujum, surish = kamerani siljitish,
  // uzoq bosib surish yoki "Ramka" = ramka bilan tanlash. Ikki barmoq: yaqinlashtirish va siljitish.
  let touchUntil = 0;
  const isTouch = () => performance.now() < touchUntil;
  function setupTouch() {
    const bar = $('#touchbar');
    let t = null; // joriy imo-ishora
    let lastTap = { t: 0, id: 0 };
    let longT = 0;
    const LONG_PRESS = 450;
    const pos = (tc) => { const r = canvas.getBoundingClientRect(); return [tc.clientX - r.left, tc.clientY - r.top]; };
    if (window.matchMedia && matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
    if (window.matchMedia && matchMedia('(max-width: 760px) and (orientation: portrait)').matches) { const mb = document.getElementById('btn-menu'); if (mb) mb.textContent = 'MENYU'; }
    // telefon portret: kartochkalar qatori ochiq boshlanadi (tab bosilganda yopiladi/ochiladi)
    if (window.matchMedia && matchMedia('(max-width: 760px) and (orientation: portrait)').matches) document.body.classList.add('dock-open');
    if (TB.STYLE_I) document.body.classList.add('ink'); // ink-art: panel va tugmalar qog'oz uslubida
    const markTouch = () => { touchUntil = performance.now() + 1500; if (!document.body.classList.contains('touch')) { document.body.classList.add('touch'); resize(); } };
    document.addEventListener('touchstart', markTouch, { passive: true, capture: true });

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      TB.Audio.init(); TB.Audio.startMusic();
      ui.mouse.inside = false;
      if (!S || paused) return;
      clearTimeout(longT);
      if (e.touches.length >= 2) {
        const [ax, ay] = pos(e.touches[0]), [bx, by] = pos(e.touches[1]);
        t = { mode: 'pinch', d0: Math.hypot(ax - bx, ay - by) || 1, z0: zoom, mx: (ax + bx) / 2, my: (ay + by) / 2 };
        ui.drag = null;
        return;
      }
      const [x, y] = pos(e.touches[0]);
      t = { mode: ui.boxMode ? 'box' : 'tap', x0: x, y0: y, x, y, cx: cam.x, cy: cam.y, ts: e.timeStamp };
      ui.mouse.x = x; ui.mouse.y = y;
      if (t.mode === 'box') ui.drag = { x0: x, y0: y, x1: x, y1: y, active: true };
      // Uzoq bosish = ramka. Taymer faqat belgi beradi; qaror birinchi surishda hodisa vaqti bo'yicha
      // qabul qilinadi, chunki sekin qurilmada surish hodisalari kechikib kelishi mumkin.
      else longT = setTimeout(() => { if (t && t.mode === 'tap') { t.long = true; ui.drag = { x0: t.x0, y0: t.y0, x1: t.x, y1: t.y, active: true }; if (navigator.vibrate) navigator.vibrate(20); } }, LONG_PRESS);
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (!S || !t) return;
      if (t.mode === 'pinch' && e.touches.length >= 2) {
        const [ax, ay] = pos(e.touches[0]), [bx, by] = pos(e.touches[1]);
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        const [wx, wy] = toWorld(t.mx, t.my);
        t.raw = TB.U.clamp((t.raw || zoom) * Math.hypot(ax - bx, ay - by) / t.d0, 0.2, 2.4);
        zoom = snapZoom(t.raw);
        const [sx, sy] = TB.Iso.toScreen(wx, wy);
        cam.x = sx - mx / zoom; cam.y = sy - my / zoom;
        t.mx = mx; t.my = my; t.z0 = zoom; t.d0 = Math.hypot(ax - bx, ay - by) || 1;
        clampCam();
        return;
      }
      const [x, y] = pos(e.touches[0]);
      t.x = x; t.y = y; ui.mouse.x = x; ui.mouse.y = y;
      if (t.mode === 'tap' && Math.hypot(x - t.x0, y - t.y0) > 12) {
        clearTimeout(longT);
        if (e.timeStamp - t.ts >= LONG_PRESS) { t.mode = 'box'; ui.drag = { x0: t.x0, y0: t.y0, x1: x, y1: y, active: true }; }
        else { t.mode = 'pan'; t.long = false; ui.drag = null; }
      }
      if (t.mode === 'pan') { cam.x = t.cx - (x - t.x0) / zoom; cam.y = t.cy - (y - t.y0) / zoom; clampCam(); }
      else if (t.mode === 'box' && ui.drag) { ui.drag.x1 = x; ui.drag.y1 = y; }
    }, { passive: false });

    const end = (e) => {
      e.preventDefault();
      clearTimeout(longT);
      if (!S || !t) return;
      if (e.touches.length) { if (t.mode === 'pinch') t = { mode: 'none' }; return; }
      const g = t; t = null;
      if (g.mode === 'box') { boxSelect(ui.drag || { x0: g.x0, y0: g.y0, x1: g.x, y1: g.y }, false); ui.drag = null; ui.boxMode = false; updateTouchBar(); return; }
      if (g.mode === 'tap' && g.long) { ui.drag = null; return; }
      if (g.mode !== 'tap' || paused) return;
      tapAt(g.x0, g.y0, lastTap);
    };
    canvas.addEventListener('touchend', end, { passive: false });
    canvas.addEventListener('touchcancel', (e) => { clearTimeout(longT); t = null; ui.drag = null; e.preventDefault(); }, { passive: false });

    // Mini-xarita telefonda juda kichik: bosilganda katta radar ochiladi
    mini.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (!S) return;
      toggleRadar(true);
    }, { passive: false });
    // Katta radar: bosib yoki surib kamerani ko'chirish
    const big = $('#bigradar');
    const bigTouch = (e) => {
      e.preventDefault();
      if (!S || !hasRadar()) return;
      const r = big.getBoundingClientRect(), tc = e.touches[0];
      centerOn(...TB.R.miniToWorld(S, (tc.clientX - r.left) / r.width, (tc.clientY - r.top) / r.height));
    };
    big.addEventListener('touchstart', bigTouch, { passive: false });
    big.addEventListener('touchmove', bigTouch, { passive: false });

    bar.querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => {
        if (!S || paused) return;
        TB.Audio.play('click');
        const a = b.dataset.tact;
        if (a === 'all') {
          ui.selected.clear();
          for (const u of S.entities) if (!u.dead && u.t === 'u' && u.owner === 0 && TB.UNITS[u.kind].weapon && onScreen(u.x, u.y)) ui.selected.add(u.id);
          if (!ui.selected.size) for (const u of S.entities) if (!u.dead && u.t === 'u' && u.owner === 0 && TB.UNITS[u.kind].weapon) ui.selected.add(u.id);
          refreshSelInfo();
        } else if (a === 'box') ui.boxMode = !ui.boxMode;
        else if (a === 'amove') { if (ownUnitsSelected().length) ui.attackMove = !ui.attackMove; else notify('Avval birliklarni tanlang', 'warn'); }
        else if (a === 'clear') { ui.placing = null; ui.superTarget = 0; ui.attackMove = false; ui.boxMode = false; ui.selected.clear(); refreshSelInfo(); }
        updateTouchBar();
      });
    });
  }
  function updateTouchBar() {
    const bar = $('#touchbar');
    bar.querySelector('[data-tact=box]').classList.toggle('on', !!ui.boxMode);
    bar.querySelector('[data-tact=amove]').classList.toggle('on', !!ui.attackMove);
    bar.classList.toggle('tb-on', ui.selected.size > 0 || !!ui.boxMode || !!ui.attackMove);
  }
  // Bitta bosish: joylashtirish, superqurol, tanlash yoki buyruq
  function tapAt(x, y, lastTap) {
    const [wx, wy] = toWorld(x, y);
    if (ui.placing) { ui.mouse.x = x; ui.mouse.y = y; ui.mouseWorld = [wx, wy]; tryPlace(); return; }
    if (ui.superTarget) {
      const b = S.byId.get(ui.superTarget);
      ui.superTarget = 0;
      if (b && E.fireSuper(S, b, wx, wy)) notify(TB.BUILDINGS[b.kind].superweapon.name + ' uçirildi!', 'alert');
      return;
    }
    const h = pick(x, y);
    if (ui.attackMove) { command(wx, wy, true, h); ui.attackMove = false; updateTouchBar(); return; }
    const now = performance.now();
    if (h && h.owner === 0) {
      // Ikki marta bosish: ekrandagi shu turdagi barcha birliklar
      if (h.t === 'u' && lastTap.id === h.id && now - lastTap.t < 350) {
        for (const u of S.entities) if (!u.dead && u.t === 'u' && u.owner === 0 && u.kind === h.kind && onScreen(u.x, u.y)) ui.selected.add(u.id);
      } else if (h.t === 'b' && ownUnitsSelected().length) {
        // O'z binosiga: garnizon, ta'mir yoki ruda topshirish buyrug'i
        command(wx, wy, false, h);
        lastTap.t = now; lastTap.id = h.id;
        return;
      } else {
        ui.selected.clear(); ui.selected.add(h.id);
      }
      TB.Audio.play('select');
      lastTap.t = now; lastTap.id = h.id;
      refreshSelInfo();
      return;
    }
    if (h && !ownUnitsSelected().length) { ui.selected.clear(); ui.selected.add(h.id); refreshSelInfo(); return; }
    if (ownUnitsSelected().length || selectedEntities().some((e) => e.t === 'b' && e.owner === 0)) { command(wx, wy, false, h); return; }
    ui.selected.clear(); refreshSelInfo();
  }
  // Ramka ichidagi o'z birliklarini tanlash (sichqoncha va sensor uchun umumiy)
  function boxSelect(d, add) {
    const x0 = Math.min(d.x0, d.x1), x1 = Math.max(d.x0, d.x1);
    const y0 = Math.min(d.y0, d.y1), y1 = Math.max(d.y0, d.y1);
    if (!add) ui.selected.clear();
    const inBox = S.entities.filter((u) => {
      if (u.dead || u.t !== 'u' || u.owner !== 0) return false;
      const [cx, cy] = toCanvas(u.x, u.y, TB.UNITS[u.kind].air ? TB.alt(TB.UNITS[u.kind], u) + 4 : 6);
      return cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1;
    });
    const combat = inBox.filter((u) => u.kind !== 'harvester');
    for (const u of (combat.length ? combat : inBox)) ui.selected.add(u.id);
    if (inBox.length) TB.Audio.play('select');
    refreshSelInfo();
  }

  // ---------- Sichqoncha ----------
  function setupInput() {
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousemove', (e) => {
      if (isTouch()) return;
      const r = canvas.getBoundingClientRect();
      ui.mouse.x = e.clientX - r.left; ui.mouse.y = e.clientY - r.top; ui.mouse.inside = true;
      if (ui.drag) {
        ui.drag.x1 = ui.mouse.x; ui.drag.y1 = ui.mouse.y;
        if (Math.abs(ui.drag.x1 - ui.drag.x0) + Math.abs(ui.drag.y1 - ui.drag.y0) > 8) ui.drag.active = true;
      }
    });
    canvas.addEventListener('mouseleave', () => { ui.mouse.inside = false; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (!S) return;
      const [wx, wy] = toWorld(ui.mouse.x, ui.mouse.y);
      zoom = ZOOMS[TB.U.clamp(ZOOMS.indexOf(zoom) + (e.deltaY < 0 ? 1 : -1), 0, ZOOMS.length - 1)];
      // Sichqoncha ostidagi nuqta joyida qolsin
      const [sx, sy] = TB.Iso.toScreen(wx, wy);
      cam.x = sx - ui.mouse.x / zoom; cam.y = sy - ui.mouse.y / zoom;
      clampCam();
    }, { passive: false });
    canvas.addEventListener('mouseenter', (e) => {
      if (isTouch()) return;
      const r = canvas.getBoundingClientRect();
      ui.mouse.x = e.clientX - r.left; ui.mouse.y = e.clientY - r.top; ui.mouse.inside = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      if (isTouch()) return;
      TB.Audio.init(); TB.Audio.startMusic();
      if (!S || paused) return;
      const [wx, wy] = toWorld(ui.mouse.x, ui.mouse.y);
      if (e.button === 0) {
        // Devor: bosib sudrab chiziladi, qo'yib yuborilganda quriladi
        if (ui.placing === 'wall') { ui.wallStart = [Math.floor(wx / T), Math.floor(wy / T)]; return; }
        if (ui.placing) { tryPlace(); return; }
        if (ui.superTarget) {
          const b = S.byId.get(ui.superTarget);
          ui.superTarget = 0; canvas.style.cursor = '';
          if (b && E.fireSuper(S, b, wx, wy)) notify(TB.BUILDINGS[b.kind].superweapon.name + ' uçirildi!', 'alert');
          return;
        }
        if (ui.attackMove) { command(wx, wy, true, pick(ui.mouse.x, ui.mouse.y)); ui.attackMove = false; canvas.style.cursor = ''; return; }
        ui.drag = { x0: ui.mouse.x, y0: ui.mouse.y, x1: ui.mouse.x, y1: ui.mouse.y, active: false, shift: e.shiftKey };
      } else if (e.button === 1) {
        // O'rta tugma: xaritani ushlab sudrash
        e.preventDefault();
        pan = { kind: 'grab', x: e.clientX, y: e.clientY };
        canvas.style.cursor = 'grabbing';
      } else if (e.button === 2) {
        if (ui.placing) { ui.placing = null; return; }
        if (ui.superTarget) { ui.superTarget = 0; canvas.style.cursor = ''; return; }
        if (ui.attackMove) { ui.attackMove = false; canvas.style.cursor = ''; return; }
        // O'ng tugma: qo'yib yuborilganda buyruq; bosib turib surilsa tezkor kamera (RA2 uslubi)
        pan = { kind: 'right', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, ctrl: e.ctrlKey };
      }
    });
    window.addEventListener('mousemove', (e) => {
      winMouse.x = e.clientX; winMouse.y = e.clientY; winMouse.inside = true;
      if (!pan || !S) return;
      if (pan.kind === 'grab') {
        cam.x -= (e.clientX - pan.x) / zoom; cam.y -= (e.clientY - pan.y) / zoom;
        pan.x = e.clientX; pan.y = e.clientY; clampCam();
      } else {
        pan.x = e.clientX; pan.y = e.clientY;
        if (!pan.moved && Math.hypot(pan.x - pan.x0, pan.y - pan.y0) > 10) { pan.moved = true; canvas.style.cursor = 'move'; }
      }
    });
    document.addEventListener('mouseleave', () => { winMouse.inside = false; });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && ui.wallStart && S && ui.placing === 'wall') {
        const [wx, wy] = toWorld(ui.mouse.x, ui.mouse.y), s0 = ui.wallStart;
        ui.wallStart = null;
        const n = E.placeWallLine(S, 0, s0[0], s0[1], Math.floor(wx / T), Math.floor(wy / T));
        if (n) ui.placing = null; else { TB.Audio.play('error'); notify("Bu yerga qurib bölmaydi", 'warn'); }
        return;
      }
      if (pan && ((e.button === 1 && pan.kind === 'grab') || (e.button === 2 && pan.kind === 'right'))) {
        const p0 = pan; pan = null; canvas.style.cursor = '';
        if (p0.kind === 'right' && !p0.moved && S && !paused) {
          const [wx, wy] = toWorld(ui.mouse.x, ui.mouse.y);
          command(wx, wy, p0.ctrl, pick(ui.mouse.x, ui.mouse.y));
        }
        return;
      }
      if (e.button !== 0 || !ui.drag || !S) return;
      const d = ui.drag; ui.drag = null;
      if (d.active) {
        boxSelect(d, d.shift);
        return;
      } else {
        const t = pick(d.x0, d.y0);
        if (!d.shift) ui.selected.clear();
        if (t) {
          if (d.shift && ui.selected.has(t.id)) ui.selected.delete(t.id); else ui.selected.add(t.id);
          if (t.owner === 0) TB.Audio.play('select');
        }
      }
      refreshSelInfo();
    });
    canvas.addEventListener('dblclick', () => {
      if (!S) return;
      const t = pick(ui.mouse.x, ui.mouse.y);
      if (!t || t.t !== 'u' || t.owner !== 0) return;
      for (const u of S.entities) {
        if (!u.dead && u.t === 'u' && u.owner === 0 && u.kind === t.kind && onScreen(u.x, u.y)) ui.selected.add(u.id);
      }
      refreshSelInfo();
    });

    // Mini-xarita
    let miniDrag = false;
    const miniPos = (e) => {
      const r = mini.getBoundingClientRect();
      return TB.R.miniToWorld(S, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    mini.addEventListener('contextmenu', (e) => e.preventDefault());
    mini.addEventListener('mousedown', (e) => {
      if (!S || !hasRadar()) return;
      const [x, y] = miniPos(e);
      if (e.button === 0) { miniDrag = true; centerOn(x, y); }
      else if (e.button === 2) command(x, y, e.ctrlKey);
    });
    // Katta radar sichqoncha bilan: chap — kamera, o'ng — buyruq
    const bigR = $('#bigradar');
    let bigDrag = false;
    const bigPos = (e) => { const r = bigR.getBoundingClientRect(); return TB.R.miniToWorld(S, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
    bigR.addEventListener('contextmenu', (e) => e.preventDefault());
    bigR.addEventListener('mousedown', (e) => {
      if (isTouch() || !S || !hasRadar()) return;
      const [x, y] = bigPos(e);
      if (e.button === 0) { bigDrag = true; centerOn(x, y); }
      else if (e.button === 2) command(x, y, e.ctrlKey);
    });
    window.addEventListener('mousemove', (e) => { if (bigDrag && S) { const [x, y] = bigPos(e); centerOn(x, y); } });
    window.addEventListener('mouseup', () => { bigDrag = false; });
    $('#btn-radar').addEventListener('click', (e) => { e.stopPropagation(); if (S) toggleRadar(); });
    $('#radar-close').addEventListener('click', () => toggleRadar(false));
    window.addEventListener('mousemove', (e) => { if (miniDrag && S) { const [x, y] = miniPos(e); centerOn(x, y); } });
    window.addEventListener('mouseup', () => { miniDrag = false; });

    setupTouch();

    // Klaviatura
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      keys[e.key] = true;
      if (!S) return;
      const k = e.key.toLowerCase();
      if (e.key === 'Escape') {
        if (radarOpen) toggleRadar(false);
        else if (ui.placing) ui.placing = null;
        else if (ui.superTarget) { ui.superTarget = 0; canvas.style.cursor = ''; }
        else if (ui.attackMove) { ui.attackMove = false; canvas.style.cursor = ''; }
        else if (paused) resume();
        else showPause();
        return;
      }
      // Pauzada P o'yinni davom ettiradi
      if (paused) { if (k === 'p') resume(); return; }
      if (k === 'm') { toggleRadar(); return; }
      if (/^[0-9]$/.test(e.key)) {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          ui.groups[e.key] = ownUnitsSelected().map((u) => u.id);
          notify(`${e.key}-guruh saqlandi`);
        } else {
          const grp = (ui.groups[e.key] || []).filter((id) => S.byId.get(id));
          if (grp.length) {
            const now = performance.now();
            if (ui.lastGroup === e.key && now - ui.lastGroupT < 350) {
              const u = S.byId.get(grp[0]); centerOn(u.x, u.y);
            }
            ui.lastGroup = e.key; ui.lastGroupT = now;
            ui.selected = new Set(grp); refreshSelInfo();
          }
        }
        return;
      }
      if (k === 's') { for (const u of ownUnitsSelected()) E.orderStop(S, u); }
      else if (k === 'a') { if (ownUnitsSelected().length) { ui.attackMove = true; canvas.style.cursor = CUR_ATK; } }
      else if (k === 'd') deploySelected();
      else if (k === 'h') {
        const hq = S.entities.find((x) => x.owner === 0 && x.kind === 'hq');
        if (hq) centerOn(hq.x, hq.y);
      } else if (k === ' ') {
        e.preventDefault();
        const sel = selectedEntities();
        if (sel.length) centerOn(sel[0].x, sel[0].y);
      } else if (k === 'p') showPause();
      else if (k === 'q') setTab('building');
      else if (k === 'w') setTab('infantry');
      else if (k === 'e') setTab('vehicle');
      else if (k === 'r') setTab('airsea');
      else if (k === 't') setTab('defense');
      else if (e.key === 'Delete') sellSelected();
    });
    window.addEventListener('keyup', (e) => { keys[e.key] = false; });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  }

  // ---------- Yon panel ----------
  // Alohida katta radar oynasi
  let radarOpen = false, bigT = 0;
  function toggleRadar(on = !radarOpen) {
    radarOpen = on;
    $('#radarbig').hidden = !on;
    $('#btn-radar').classList.toggle('active', on);
    if (on && S) { bigT = 0; TB.R.drawMinimap($('#bigradar').getContext('2d'), S, cam, VW(), VH(), hasRadar()); }
  }
  function hasRadar() {
    return !!(S && S.entities.some((e) => !e.dead && e.owner === 0 && (e.kind === 'radar' || e.kind === 'superradar') && e.built >= 1) && !S.players[0].lowPower);
  }

  function setTab(tab) {
    ui.tab = tab;
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.bbtn').forEach((b) => { b.style.display = b.dataset.tab === tab ? '' : 'none'; });
  }

  function buildSidebar() {
    const grid = $('#buildgrid');
    grid.innerHTML = '';
    for (const [tab, kinds] of Object.entries(TABS)) {
      for (const kind of kinds) {
        const def = TB.BUILDINGS[kind] || TB.UNITS[kind];
        if (def.faction !== undefined && def.faction !== S.players[0].faction) continue;
        if (def.colony && def.colony !== S.players[0].colony) continue;
        const el = document.createElement('div');
        el.className = 'bbtn'; el.dataset.tab = tab; el.dataset.kind = kind;
        const ic = TB.R.icon(kind, 0);
        el.appendChild(ic);
        el.insertAdjacentHTML('beforeend',
          `<div class="prog"></div><div class="lbl">${TB.U.esc(def.name)}</div><div class="cost">$${E.costOf(S, 0, kind)}</div><div class="badge"></div><div class="state"></div>`);
        el.addEventListener('mousedown', (e) => { TB.Audio.init(); onBuildClick(kind, e); });
        el.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          // Telefonda uzoq bosish = navbatdan bekor qilish (sichqonchada o'ng tugma buni bajaradi)
          if (isTouch() && S && !paused) { if (ui.placing === kind) ui.placing = null; if (E.cancel(S, 0, kind)) { TB.Audio.play('click'); notify(def.name + ' bekor qilindi'); } }
        });
        grid.appendChild(el);
        buttons[kind] = { el, prog: el.querySelector('.prog'), badge: el.querySelector('.badge'), state: el.querySelector('.state') };
      }
    }
    document.querySelectorAll('#tabs button').forEach((b) => {
      // telefon: bo'lim bosilganda kartochkalar qatori ochiladi, qayta bosilsa yopiladi
      b.onclick = () => { const was = b.classList.contains('active') && document.body.classList.contains('dock-open'); setTab(b.dataset.tab); document.body.classList.toggle('dock-open', !was); window.dispatchEvent(new Event('resize')); };
      const key = TAB_KEYS[b.dataset.tab];
      if (key && !b.querySelector('canvas')) {
        if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.textContent.trim());
        b.textContent = '';
        b.appendChild(picto(b.dataset.tab));
        b.insertAdjacentHTML('beforeend', `<span class="key">${key}</span>`);
      }
    });
    setTab(ui.tab);
  }

  function onBuildClick(kind, e) {
    if (!S || paused) return;
    const cat = E.catOf(kind);
    const q = S.players[0].queues[cat];
    if (e.button === 2) {
      if (ui.placing === kind) ui.placing = null;
      if (E.cancel(S, 0, kind)) TB.Audio.play('click');
      return;
    }
    const av = E.available(S, 0, kind);
    if (!av.ok) { TB.Audio.play('error'); notify(av.reason || 'Mavjud emas', 'warn'); return; }
    if (E.isStruct(cat)) {
      if (q.ready && q.list[0] === kind) { ui.placing = kind; TB.Audio.play('click'); return; }
      if (q.list.length) { TB.Audio.play('error'); notify(cat === 'defense' ? 'Boşqa mudofaa inşooti qurilmoqda' : 'Boşqa bino qurilmoqda', 'warn'); return; }
    }
    if (E.enqueue(S, 0, kind, e.shiftKey ? 5 : 1)) TB.Audio.play('click');
    else TB.Audio.play('error');
  }

  function updateSidebar() {
    const p = S.players[0];
    $('#credits').textContent = '$' + Math.floor(p.credits);
    const max = Math.max(p.power, p.powerUsed, 1);
    $('#powerfill').style.width = Math.min(100, (p.power / max) * 100) + '%';
    $('#powerused').style.left = Math.min(100, (p.powerUsed / max) * 100) + '%';
    $('#powertext').classList.toggle('low', !!p.lowPower);
    $('#powertext').textContent = p.lowPower ? `⚡ Yetmaydi: ${p.power} / ${p.powerUsed}` : `⚡ Energiya: ${p.power} / ${p.powerUsed}`;
    $('#powertext').classList.toggle('low', p.lowPower);
    $('#gametime').textContent = TB.U.fmtTime(S.time);
    updateObjectives();
    // Superqurol paneli
    const sp = $('#superpanel');
    const sws = S.entities.filter((e) => !e.dead && e.owner === 0 && e.t === 'b' && TB.BUILDINGS[e.kind].superweapon && e.built >= 1);
    if (!sws.length) { sp.style.display = 'none'; }
    else {
      sp.style.display = '';
      const b = sws[0], sw = TB.BUILDINGS[b.kind].superweapon;
      const ready = b.charge >= sw.charge;
      sp.classList.toggle('ready', ready);
      sp.dataset.id = b.id;
      sp.innerHTML = `<div class="swname">${TB.U.esc(sw.name)}</div><div class="swbar"><div style="width:${(b.charge / sw.charge) * 100}%"></div></div>` +
        `<div class="swstate">${ready ? 'TAYYOR — bosing va nişonni tanlang' : TB.U.fmtTime(sw.charge - b.charge) + (p.lowPower ? ' (energiya yetmaydi)' : '')}</div>`;
    }
    for (const [kind, b] of Object.entries(buttons)) {
      const cat = E.catOf(kind);
      const q = p.queues[cat];
      const def = TB.BUILDINGS[kind] || TB.UNITS[kind];
      const av = E.available(S, 0, kind);
      b.el.classList.toggle('locked', !av.ok);
      b.el.title = `${def.name} — $${E.costOf(S, 0, kind)}\n${def.desc}${unlocksText(kind)}${av.ok ? '' : '\n' + av.reason}`;
      const n = q.list.filter((k) => k === kind).length;
      const head = q.list[0] === kind;
      b.prog.style.height = head ? (100 - (q.progress / E.costOf(S, 0, kind)) * 100) + '%' : '0%';
      b.el.classList.toggle('building', head && !q.ready);
      b.badge.textContent = n > 1 ? n : '';
      const ready = E.isStruct(cat) && head && q.ready;
      b.el.classList.toggle('ready', ready);
      b.state.textContent = ready ? 'TAYYOR' : head && p.credits <= 0 ? "PUL YÖQ" : !av.ok && av.reason.startsWith('Kerak: ') ? '🔒 ' + av.reason.slice(7) : '';
      b.state.classList.toggle('need', !av.ok);
      b.el.classList.toggle('busy', E.isStruct(cat) && q.list.length > 0 && !head);
    }
  }

  function refreshSelInfo() {
    const box = $('#selinfo');
    if (!S) { box.innerHTML = ''; return; }
    // Birliklar va binolar birga tanlanmaydi: birlik bo'lsa, binolar chiqarib tashlanadi
    if (ownUnitsSelected().length) for (const e of selectedEntities()) if (e.t === 'b') ui.selected.delete(e.id);
    const sel = selectedEntities();
    if (!sel.length) { box.innerHTML = (isTouch() || document.body.classList.contains('touch') ? '<div class="hint">Birlikni bosing yoki "Ramka"/"Hammasi" bilan tanlang. Keyin yerni bosing: yuriş, duşmanni bosing: hujum</div>' : '<div class="hint">Birliklarni tanlang: siçqonça bilan ramka çizing</div>'); return; }
    if (sel.length === 1) {
      const e = sel[0], d = E.def(e);
      let html = `<div class="sname" style="color:${TB.TEAMS[e.owner].light}">${TB.U.esc(d.name)}</div>`;
      html += `<div class="shp">HP: ${Math.ceil(e.hp)} / ${d.hp}</div>`;
      if (e.t === 'u' && e.kills) html += `<div class="shp">Yöq qilgan: ${e.kills}</div>`;
      if (e.kind === 'harvester') html += `<div class="shp">Yuk: ${Math.floor(e.cargo)} / ${d.capacity}</div>`;
      if (e.t === 'u' && e.kills >= 3) html += `<div class="shp">${e.kills >= 7 ? 'Elita ★★ (+50% zarar, özini tiklaydi)' : 'Veteran ★ (+25% zarar)'}</div>`;
      if (e.garrison) html += `<div class="shp">Içida: ${e.garrison.length} / ${E.garCap(e)} robot${e.floors > 1 ? ` (${e.floors} qavat)` : ''}</div>`;
      if (d.superweapon) html += `<div class="shp">Zaryad: ${Math.floor((e.charge / d.superweapon.charge) * 100)}%</div>`;
      if (e.owner === 0) {
        html += '<div class="sbtns">';
        if (e.kind === 'house') {
          if (e.garrison && e.garrison.length) html += `<button data-act="evac">Çiqariş</button>`;
        } else if (e.t === 'b') {
          html += `<button data-act="repair">${e.repairing ? "Ta'mirni töxtatiş" : "Ta'mirlash"}</button>`;
          html += `<button data-act="sell">Sotiş</button>`;
          if (d.produces) html += `<button data-act="primary">Asosiy</button>`;
        } else if (e.kind === 'mcv') html += `<button data-act="deploy">Joylaştiriş (D)</button>`;
        else html += `<button data-act="stop">Töxta (S)</button>`;
        html += '</div>';
      }
      box.innerHTML = html;
    } else {
      const counts = {};
      for (const e of sel) counts[e.kind] = (counts[e.kind] || 0) + 1;
      box.innerHTML = `<div class="sname">${sel.length} ta tanlangan</div>` +
        '<div class="chips">' + Object.entries(counts).map(([k, n]) => `<span class="chip" data-kind="${k}" title="${TB.U.esc(E.def({ t: TB.BUILDINGS[k] ? 'b' : 'u', kind: k }).name)}"><b>×${n}</b></span>`).join('') + '</div>' +
        (sel.some((e) => e.owner === 0 && e.t === 'u') ? `<div class="sbtns"><button data-act="stop" title="Töxtaş (S)">Töxta</button><button data-act="amove" title="Hujumkor yuriş (A yoki Ctrl + öng tugma)">Hujum yurişi</button></div>` : '');
    }
    box.querySelectorAll('.chip[data-kind]').forEach((c) => c.prepend(smallIcon(c.dataset.kind)));
    box.querySelectorAll('button[data-act]').forEach((b) => {
      if (PICTO[b.dataset.act]) {
        b.title = b.title || b.textContent.trim(); b.setAttribute('aria-label', b.title);
        b.textContent = ''; b.classList.add('ico');
        const pc = TB.STYLE_I ? (b.dataset.act === 'sell' ? '#a8701d' : b.dataset.act === 'amove' ? '#A63A3A' : '#1e2022') : (b.dataset.act === 'sell' ? '#ffd860' : b.dataset.act === 'amove' ? '#ff8a6a' : '#e6e2c8');
        b.appendChild(picto(b.dataset.act, pc));
      }
      b.onclick = () => selAction(b.dataset.act);
    });
  }

  // Bino nimalarni ochishini config'dagi req ro'yxatidan hisoblaydi (qo'lda yozilgan ro'yxat eskirmasligi uchun)
  const unlockCache = {};
  function unlocksText(kind) {
    if (!TB.BUILDINGS[kind]) return '';
    const fac = S.players[0].faction, ck = kind + fac + (S.players[0].colony || '');
    if (unlockCache[ck] !== undefined) return unlockCache[ck];
    const names = [];
    for (const src of [TB.BUILDINGS, TB.UNITS]) for (const k in src) {
      const d = src[k];
      if (d.req && d.req.includes(kind) && d.buildable !== false && (d.faction === undefined || d.faction === fac) && (!d.colony || d.colony === S.players[0].colony)) names.push(d.name);
    }
    return (unlockCache[ck] = names.length ? '\nOçadi: ' + names.join(', ') : '');
  }

  function sellSelected() {
    for (const e of selectedEntities()) if (e.t === 'b' && e.owner === 0) {
      const r = E.sell(S, e);
      if (r === null) notify(`${TB.BUILDINGS[e.kind].name}ni sotib bölmaydi`);
      else notify(`${TB.BUILDINGS[e.kind].name} sotildi: +$${r}`);
    }
    ui.selected.clear(); refreshSelInfo();
  }

  function selAction(act) {
    const sel = selectedEntities();
    if (act === 'sell') sellSelected();
    else if (act === 'repair') { for (const e of sel) if (e.t === 'b') e.repairing = !e.repairing; }
    else if (act === 'primary') { for (const e of sel) if (e.t === 'b') { S.players[0].primary[TB.BUILDINGS[e.kind].produces] = e.id; notify('Asosiy bino tanlandi'); } }
    else if (act === 'deploy') deploySelected();
    else if (act === 'evac') { for (const e of sel) if (e.garrison && e.owner === 0) E.evacuate(S, e); }
    else if (act === 'stop') { for (const u of ownUnitsSelected()) E.orderStop(S, u); }
    else if (act === 'amove') { ui.attackMove = true; canvas.style.cursor = CUR_ATK; }
    refreshSelInfo();
  }

  // ---------- Menyular ----------
  // ---------- Menyu fon sahnasi ----------
  // Kichik namoyish jangi bir marta chiziladi va menyular orqasida sekin suriladigan fon bo'ladi
  let backdrop = null;
  function menuBackdrop() {
    if (backdrop !== null || S) return backdrop;
    backdrop = '';
    try {
      const D = TB.Game.newState({ seed: 2026, size: 48, difficulty: 'normal', faction: 0 });
      const [a, b] = D.starts, E2 = TB.E;
      const put = (o, kind, dx, dy) => { const s0 = o ? b : a, k = o ? -1 : 1; try { E2.createBuilding(D, o, kind, s0.x + dx * k, s0.y + dy * k, true); } catch (e) { /* joy band */ } };
      for (const o of [0, 1]) {
        put(o, 'power', -4, 1); put(o, 'refinery', 2, 2); put(o, 'barracks', -1, -4); put(o, 'factory', 3, -3);
        put(o, 'radar', -4, -3); put(o, 'turret', 6, -1); put(o, 'cannon', 5, 3); put(o, 'power', -4, 4);
      }
      const mid = { x: (a.x + b.x) / 2 * T, y: (a.y + b.y) / 2 * T };
      ['ltank', 'htank', 'ltank', 'arty', 'scout', 'rifle', 'rocket', 'rifle'].forEach((k, i) => {
        E2.createUnit(D, 0, k, mid.x - 150 + (i % 4) * 34, mid.y + 40 + (i >> 2) * 30);
        E2.createUnit(D, 1, k, mid.x + 120 + (i % 4) * 34, mid.y - 120 + (i >> 2) * 30);
      });
      for (const e of D.entities) if (e.t === 'u') e.dir = e.tdir = e.owner ? Math.PI * 0.75 : -Math.PI * 0.25;
      D.explored.fill(1); D.visible.fill(1);
      for (let o = 0; o < 2; o++) D.cache[o].counts = E2.ownedCounts(D, o);
      TB.R.buildTerrain(D);
      const c = document.createElement('canvas'); c.width = 1600; c.height = 900;
      const [mx, my] = TB.Iso.toScreen(mid.x, mid.y);
      TB.R.draw(c.getContext('2d'), D, { x: mx - 800, y: my - 450 }, { selected: new Set(), placing: null, drag: null, marker: null, hoverId: 0, mouse: { x: -1, y: -1 } }, 1, 1);
      backdrop = c.toDataURL('image/jpeg', 0.82);
    } catch (e) { console.warn('menyu foni çizilmadi', e); }
    return backdrop;
  }

  function overlay(html, cls = '') {
    // Menyu ochilganda katta radar yopiladi (u menyu ostida qolmasin)
    if (radarOpen) toggleRadar(false);
    const o = $('#overlay');
    const bg = menuBackdrop();
    o.style.setProperty('--menu-bg', bg ? `url(${bg})` : 'none');
    o.classList.toggle('ingame', !!S && !S.over);
    o.innerHTML = `<div class="panel ${cls}">${html}</div>`;
    o.classList.add('show');
    o.querySelectorAll('[data-go]').forEach((b) => {
      b.onclick = () => { TB.Audio.init(); TB.Audio.play('click'); ACTIONS[b.dataset.go](b.dataset.arg); };
    });
    return o;
  }
  function hideOverlay() { $('#overlay').classList.remove('show'); }

  function showMain() {
    paused = true;
    toggleRadar(false);
    const hasAuto = !!TB.Storage.meta('auto');
    const p = TB.Storage.profile();
    overlay(`
      <div class="mm-brand">
        <div class="mm-emblem"><span></span></div>
        <h1 class="title">TEMIR VODIY</h1>
        <div class="subtitle">Real vaqt strategiyasi</div>
        <div class="mm-tag">Temir vodiysi uçun uruş: Şimoliy Ittifoq va Qizil Qum Legioni</div>
        ${p.games ? `<div class="mm-record"><b>${p.wins}</b> ğalaba · <b>${p.losses}</b> mağlubiyat · eng yaxşi ball <b>${p.bestScore}</b></div>` : ''}
      </div>
      <div class="mm-column">
        <div class="mm-head">Boş menyu</div>
        <div class="menu">
          ${S && !S.over ? '<button data-go="resume" class="primary">Davom etiş</button>' : ''}
          ${hasAuto && !S ? '<button data-go="loadSlot" data-arg="auto">Oxirgi öyinni davom ettiriş</button>' : ''}
          <button data-go="campaign" ${S && !S.over ? '' : 'class="primary"'}>Kampaniya</button>
          <button data-go="newGame">Tezkor jang</button>
          <button data-go="load">Yuklaş</button>
          <button data-go="stats">Statistika</button>
          <button data-go="settings">Sozlamalar</button>
          <button data-go="help">Qöllanma</button>
          <button data-go="install">Örnatiş</button>
        </div>
        <div class="foot">v${TB.VERSION} · natijalar brauzer xotirasida saqlanadi</div>
      </div>`, 'mainmenu');
    ui.back = showMain;
  }

  function showNewGame() {
    const pick = 1 + Math.floor(Math.random() * TB.MAPS.length);
    overlay(`
      <h2>Tezkor jang</h2>
      <div class="form">
        <label>Qiyinlik</label>
        <div class="radios" id="ng-diff">
          ${Object.entries(TB.DIFFICULTY).map(([k, d]) => `<label><input type="radio" name="diff" value="${k}" ${k === 'normal' ? 'checked' : ''}> ${d.name}</label>`).join('')}
        </div>
        <label>Xarita raqami (1–${TB.MAPS.length})</label>
        <input type="number" id="ng-seed" min="1" max="${TB.MAPS.length}" value="${pick}">
        <label>Tomoningiz</label>
        <div class="factions">
          ${TB.FACTIONS.map((f, i) => `<label class="faction"><input type="radio" name="faction" value="${i}" ${i === 0 ? 'checked' : ''}>
            <span class="dot" style="background:${f.color}"></span> <b>${f.name}</b><div class="fdesc">${f.desc}</div></label>`).join('')}
        </div>
        <label>Koloniya</label>
        <div class="factions colonies" id="ng-colony"></div>
      </div>
      <div class="menu row">
        <button data-go="back">Orqaga</button>
        <button data-go="start" class="primary">Boşlaş</button>
      </div>`);
    // Koloniyalar tanlangan fraksiyaga qarab chiqadi
    const renderColonies = () => {
      const fac = parseInt(document.querySelector('input[name=faction]:checked').value, 10) || 0;
      $('#ng-colony').innerHTML = TB.coloniesOf(fac).map((c, i) => `<label class="faction colony"><input type="radio" name="colony" value="${c.id}" ${i === 0 ? 'checked' : ''}>
        <b>${TB.U.esc(c.name)}</b><div class="fdesc">${TB.U.esc(c.desc)}</div></label>`).join('');
    };
    document.querySelectorAll('input[name=faction]').forEach((r) => { r.onchange = renderColonies; });
    renderColonies();
  }

  // ---------- Kampaniya ----------
  let campDiff = 'normal';
  function starsHtml(n) { return '<span class="stars">' + [1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('') + '</span>'; }
  function showCampaign() {
    const C = TB.Campaign, p = C.progress();
    const tut = C.CHAPTERS.filter((ch) => ch.tutorial).map((ch) => C.chapterMissions(ch.id).map((m) =>
      `<button class="mission tutorial" data-go="briefing" data-arg="${m.id}"><span class="mnum">?</span><span class="mname">${ch.name}: ${m.title}<small>Yangi boşlovçilar uçun: baza, iqtisod, qöşin va hujum</small></span>${starsHtml(p.stars[m.id] || 0)}</button>`).join('')).join('');
    const cols = C.CHAPTERS.filter((ch) => !ch.tutorial).map((ch) => {
      const f = TB.FACTIONS[ch.faction];
      const rows = C.chapterMissions(ch.id).map((m, i) => {
        const open = C.unlocked(m.id, p);
        return `<button class="mission ${open ? '' : 'locked'}" ${open ? `data-go="briefing" data-arg="${m.id}"` : 'disabled'}>
          <span class="mnum">${i + 1}</span><span class="mname">${open ? m.title : 'Yopiq'}<small>${open ? m.place : "Oldingi missiyani bajaring"}</small></span>${starsHtml(p.stars[m.id] || 0)}</button>`;
      }).join('');
      return `<div class="chapter"><h3><span class="dot" style="background:${f.color}"></span> ${ch.name}</h3><div class="fdesc">${f.name}</div>${rows}</div>`;
    }).join('');
    overlay(`
      <h2>Kampaniya</h2>
      <div class="muted">Temir vodiysi uçun uruş. Har bir tomonning öz hikoyasi bor. Yulduzlar: Oson 1, Örta 2, Qiyin 3.</div>
      <div class="radios" id="camp-diff">
        ${Object.entries(TB.DIFFICULTY).map(([k, d]) => `<label><input type="radio" name="cdiff" value="${k}" ${k === campDiff ? 'checked' : ''}> ${d.name}</label>`).join('')}
      </div>
      ${tut}
      <div class="chapters">${cols}</div>
      <div class="menu row"><button data-go="back">Orqaga</button></div>`);
    document.querySelectorAll('input[name=cdiff]').forEach((r) => { r.onchange = () => { campDiff = r.value; }; });
    ui.back = showMain;
  }
  function showBriefing(id) {
    const m = TB.Campaign.get(id);
    const f = TB.FACTIONS[m.faction];
    overlay(`
      <div class="brief-head" style="border-color:${f.color}"><div class="muted">${f.name} · ${m.place}</div><h2>${m.title}</h2></div>
      <div class="briefing">${m.briefing.map((t) => `<p>${t}</p>`).join('')}</div>
      <h3>Vazifalar</h3>
      <ul class="objlist">${(m.seq ? m.objectives.slice(0, 1) : m.objectives).map((o) => `<li>${o.text}</li>`).join('')}${m.seq ? '<li class="muted">Keyingi vazifalar birin-ketin oçiladi</li>' : ''}</ul>
      <div class="muted">Qiyinlik: ${TB.DIFFICULTY[campDiff].name}</div>
      <div class="menu row"><button data-go="campaign">Orqaga</button><button data-go="startMission" data-arg="${m.id}" class="primary">Boşlaş</button></div>`);
    ui.back = showCampaign;
  }
  function updateObjectives() {
    const el = $('#objectives');
    if (!S || !S.mission) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    const m = TB.Campaign.get(S.mission.id);
    el.innerHTML = `<div class="ot">${m.title}</div>` + TB.Campaign.hud(S).map((o) =>
      `<div class="oi ${o.state}">${o.state === 'done' ? '✓' : o.state === 'fail' ? '✕' : '○'} ${o.text}</div>` + (o.hint ? `<div class="ohint">${o.hint}</div>` : '')).join('');
  }

  function showLoad() {
    const rows = TB.Storage.SLOTS.map((slot) => {
      const m = TB.Storage.meta(slot);
      const name = slot === 'auto' ? 'Avtosaqlaş' : `Slot ${slot}`;
      if (!m) return `<tr><td>${name}</td><td colspan="3" class="muted">Böş</td><td></td></tr>`;
      return `<tr><td>${name}</td><td>${TB.U.fmtDate(m.time)}</td><td>${TB.DIFFICULTY[m.difficulty].name}</td><td>${TB.U.fmtTime(m.gameTime)}</td>
        <td><button data-go="loadSlot" data-arg="${slot}">Yuklaş</button> <button data-go="delSlot" data-arg="${slot}" class="danger">✕</button></td></tr>`;
    }).join('');
    overlay(`<h2>Saqlangan öyinlar</h2>
      <table class="tbl"><tr><th>Slot</th><th>Sana</th><th>Qiyinlik</th><th>Öyin vaqti</th><th></th></tr>${rows}</table>
      <div class="muted">Brauzer xotirasida band: ${(TB.Storage.usage() / 1024).toFixed(0)} KB (odatda 5 MB gaça ruxsat). Xotira tölsa, eng eski saqlaşlar avtomatik öçiriladi.</div>
      <div class="menu row"><button data-go="back">Orqaga</button></div>`);
  }

  function showSave() {
    const rows = ['1', '2', '3'].map((slot) => {
      const m = TB.Storage.meta(slot);
      return `<tr><td>Slot ${slot}</td><td>${m ? TB.U.fmtDate(m.time) + ' · ' + TB.U.fmtTime(m.gameTime) : '<span class="muted">Böş</span>'}</td>
        <td><button data-go="saveSlot" data-arg="${slot}">Saqlaş</button></td></tr>`;
    }).join('');
    overlay(`<h2>Öyinni saqlaş</h2><table class="tbl">${rows}</table>
      <div class="menu row"><button data-go="pause">Orqaga</button></div>`);
  }

  function showStats() {
    const p = TB.Storage.profile();
    const h = TB.Storage.history();
    const wr = p.games ? Math.round((p.wins / p.games) * 100) : 0;
    const stat = (l, v) => `<div class="stat"><div class="sv">${v}</div><div class="sl">${l}</div></div>`;
    const hist = h.slice(0, 15).map((r) => `<tr class="${r.result}"><td>${TB.U.fmtDate(r.date)}</td><td>${r.result === 'win' ? "Ğalaba" : "Mağlubiyat"}</td>
      <td>${TB.DIFFICULTY[r.difficulty] ? TB.DIFFICULTY[r.difficulty].name : r.difficulty}</td><td>${TB.U.fmtTime(r.duration)}</td>
      <td>${r.stats.unitsKilled}/${r.stats.unitsLost}</td><td>${r.score}</td></tr>`).join('');
    overlay(`<h2>Statistika</h2>
      <div class="stats">
        ${stat("Öyinlar", p.games)}${stat("Ğalabalar", p.wins)}${stat("Mağlubiyatlar", p.losses)}${stat("Ğalaba %", wr + '%')}
        ${stat("Eng yaxşi ball", p.bestScore)}${stat("Eng tez ğalaba", p.fastestWin ? TB.U.fmtTime(p.fastestWin) : '—')}
        ${stat("Jami öyin vaqti", TB.U.fmtTime(p.playTime))}${stat("Yiğilgan ruda", '$' + p.harvested)}
        ${stat("Yöq qilingan birlik", p.unitsKilled)}${stat("Yöqotilgan birlik", p.unitsLost)}
        ${stat("Vayron qilingan bino", p.buildingsDestroyed)}${stat("Qurilgan bino", p.buildingsBuilt)}
      </div>
      <h3>Oxirgi öyinlar</h3>
      ${h.length ? `<table class="tbl small"><tr><th>Sana</th><th>Natija</th><th>Qiyinlik</th><th>Vaqt</th><th>Öldirdi/Yöqotdi</th><th>Ball</th></tr>${hist}</table>` : '<div class="muted">Hali öyin öynalmagan</div>'}
      <div class="menu row"><button data-go="back">Orqaga</button><button data-go="clearStats" class="danger">Statistikani tozalaş</button><button data-go="clearCampaign" class="danger">Kampaniyani qaytadan boşlaş</button></div>`);
  }

  function showSettings() {
    const o = overlay(`<h2>Sozlamalar</h2>
      <div class="form">
        <label>Ovoz balandligi</label><input type="range" id="set-vol" min="0" max="1" step="0.05" value="${settings.volume}">
        <label>Kamera tezligi</label><input type="range" id="set-scroll" min="0.4" max="2.5" step="0.1" value="${settings.scroll}">
        <label class="chk"><input type="checkbox" id="set-music" ${settings.music ? 'checked' : ''}> Fon musiqasi</label>
        <label class="chk"><input type="checkbox" id="set-fps" ${settings.fps ? 'checked' : ''}> FPS körsatkiçi</label>
        <label>Grafika uslubi</label><select id="set-style"><option value="" ${settings.style !== 'ink' ? 'selected' : ''}>Klassik</option><option value="ink" ${settings.style === 'ink' ? 'selected' : ''}>Ink (qog'oz chizma)</option></select>
      </div>
      <div class="menu row"><button data-go="back">Orqaga</button></div>`);
    o.querySelector('#set-style').onchange = (e) => {
      // O'yin davom etayotgan bo'lsa sahifa qayta yuklanmaydi (o'yin yo'qolmasin): uslub keyingi o'yinda qo'llanadi
      settings.style = e.target.value; TB.Storage.saveSettings(settings);
      if (S) notify("Uslub keyingi o'yinda qo'llanadi", 'good');
      else location.reload();
    };
    o.querySelector('#set-fps').onchange = (e) => { settings.fps = e.target.checked; TB.Storage.saveSettings(settings); fpsReset(); };
    o.querySelector('#set-vol').oninput = (e) => { settings.volume = +e.target.value; TB.Audio.setVolume(settings.volume); TB.Storage.saveSettings(settings); };
    o.querySelector('#set-scroll').oninput = (e) => { settings.scroll = +e.target.value; TB.Storage.saveSettings(settings); };
    o.querySelector('#set-music').onchange = (e) => { settings.music = e.target.checked; TB.Audio.setMusic(settings.music); TB.Storage.saveSettings(settings); };
  }

  // O'rnatish: telefon yoki kompyuterga ilova sifatida (PWA), yoki fayllarni yuklab olib lokal ishga tushirish
  function showInstall() {
    ui.back = showMain;
    const I = window.TBInstall || {};
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const web = /^https?:$/.test(location.protocol);
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const sw = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
    let status, action = '';
    if (standalone || I.installed) status = "✓ Öyin ilova sifatida örnatilgan. Uni boş ekrandagi (yoki Boşlaş menyusidagi) Temir Vodiy belgisidan oçing.";
    else if (!web) status = "Öyin hozir fayldan (file://) oçilgan. Ilova sifatida örnatiş uçun uni veb-manzildan yoki pastdagi lokal server orqali oçing.";
    else if (I.prompt) { status = "Brauzeringiz öyinni ilova sifatida örnatişga tayyor."; action = `<button data-go="doInstall" class="primary">Ilova sifatida örnatiş</button>`; }
    else if (ios) status = "iPhone/iPad: Safari'da pastdagi «Ulaşiş» tugmasini bosing va «Boş ekranga qöşiş»ni tanlang.";
    else status = "Brauzer menyusidan (⋮) «Ilovani örnatiş» yoki «Boş ekranga qöşiş»ni tanlang. Tugma körinmasa, sahifani bir marta yangilang.";
    overlay(`
      <h2>Örnatiş</h2>
      <p class="inst-status">${status}</p>
      ${action ? `<div class="menu">${action}</div>` : ''}
      <p class="inst-net">${web ? (sw ? "✓ Oflayn rejim yoqilgan: öyin internetsiz ham oçiladi." : "Oflayn rejim birinçi oçilişdan keyin yoqiladi: sahifani bir marta yangilang.") : ''}</p>
      <div class="inst-grid">
        <div><h3>📱 Telefon (Android)</h3><ol>
          <li>Öyinni Chrome'da veb-manzildan oçing.</li>
          <li>Şu oynadagi «Ilova sifatida örnatiş» tugmasini bosing yoki Chrome menyusi (⋮) → «Ilovani örnatiş».</li>
          <li>Boş ekranda Temir Vodiy belgisi paydo böladi. Öyin töliq ekranda, internetsiz ham oçiladi.</li></ol></div>
        <div><h3>📱 iPhone / iPad</h3><ol>
          <li>Öyinni Safari'da oçing.</li>
          <li>«Ulaşiş» (kvadrat va strelka) → «Boş ekranga qöşiş».</li></ol></div>
        <div><h3>💻 Kompyuter (Chrome / Edge)</h3><ol>
          <li>Manzil satrining öng tomonidagi «Örnatiş» belgisini yoki şu oynadagi tugmani bosing.</li>
          <li>Öyin alohida oynada oçiladi va Boşlaş menyusiga qöşiladi.</li></ol></div>
        <div><h3>📦 Fayllardan (internetsiz)</h3><ol>
          <li>Loyiha arxivini (ZIP) yuklab oling va oçing.</li>
          <li>Windows: <b>start.bat</b>, Linux/Mac: <b>start.ş</b> ni işga tuşiring (Node.js yoki Python kerak). Öyin <b>http://localhost:8080</b> da oçiladi va u yerdan örnatiş mumkin.</li>
          <li>Yoki şunçaki <b>index.html</b> ni brauzerda oçing: öyin işlaydi, faqat ilova sifatida örnatilmaydi.</li></ol></div>
      </div>
      <p class="inst-net">Natijalar va saqlangan öyinlar şu brauzer xotirasida qoladi: örnatilgan ilova ham ularni köradi.</p>
      <div class="menu row"><button data-go="back">Orqaga</button></div>`, 'wide');
  }

  function showHelp() {
    overlay(`<h2>Qöllanma</h2>
      <div class="help">
        <p><b>Maqsad:</b> duşmanning barça binolarini (va köçma ştabini) yöq qiling.</p>
        <p><b>Iqtisod:</b> Elektr stansiyasi → Ruda zavodi quring. Yiğuvçi temir rangli rudani yiğib pulga aylantiradi. Energiya yetmasa, quriliş sekinlaşadi va minoralar sust otadi.</p>
        <table class="tbl small">
          <tr><td>Çap tugma / ramka</td><td>Tanlaş (Shift — qöşiş, ikki marta bosiş — bir turdagilar)</td></tr>
          <tr><td>Öng tugma</td><td>Yuriş / hujum / ruda yiğiş / yiğiliş nuqtasi</td></tr>
          <tr><td>Ctrl + öng tugma, yoki A</td><td>Hujumkor yuriş (yölda duşmanga hujum qiladi)</td></tr>
          <tr><td>S</td><td>Töxtaş</td></tr>
          <tr><td>D</td><td>Köçma ştabni joylaştiriş</td></tr>
          <tr><td>Ctrl + 1..9 / 1..9</td><td>Guruh saqlaş / tanlaş (ikki marta — kamera)</td></tr>
          <tr><td>Strelkalar, ekran çeti</td><td>Kamerani suriş (çetda tursa tezlaşadi)</td></tr>
          <tr><td>Öng tugmani bosib suriş</td><td>Tezkor kamera: qança uzoq sursangiz, şunça tez</td></tr>
          <tr><td>Örta tugma (ğildirak) bilan sudraş</td><td>Xaritani uşlab siljitiş</td></tr>
          <tr><td>Siçqonça ğildiragi</td><td>Zoom: 2 bosqiç (1x, 2x)</td></tr>
          <tr><td>Piyoda + öng tugma fuqaro binosiga</td><td>Binoga kiriş (garnizon), "Çiqariş" tugmasi bilan çiqariş</td></tr>
          <tr><td>Şar-muhandis + öng tugma binoga</td><td>Duşman binosini egallaş / öz binosini ta'mirlaş</td></tr>
          <tr><td>Superqurol paneli</td><td>Tayyor bölganda bosing, keyin nişonni tanlang</td></tr>
          <tr><td>H / Probel</td><td>Ştabga / tanlanganga ötiş</td></tr>
          <tr><td>Q / T / W / E / R</td><td>Binolar / Mudofaa / Piyoda / Texnika / Havo va dengiz bölimi</td></tr>
          <tr><td>M yoki ⤢ tugmasi</td><td>Katta radar (telefonda mini-xaritani bosing)</td></tr>
          <tr><td>Delete</td><td>Tanlangan binoni sotiş</td></tr>
          <tr><td>Esc / P</td><td>Menyu va pauza</td></tr>
        </table>
        <p><b>Fraksiyalar:</b> Şimoliy Ittifoq — Ştativ-snayper, Soya-android (körinmas), Qalqon tanki, Relsli töp minorasi, orbital zarba. Qizil Qum Legioni — Minomyot-android, Gorilla-mex (zirhli piyoda robot), Qöçqor taran tanki, Qum girdobi minorasi, ballistik raketa. Laboratoriya kemalari: Şimoliy Ittifoqda Radar kreyseri (havoga qarşi, suvosti kemalarini foş qiladi), Legionda Legion suvosti kemasi (körinmas, torpedasi kemalar va qirğoqdagi binolarga). Samolyotlar (Burgut qiruvçisi va Qarçiğay bombardimonçisi) faqat buyruq bilan hujum qiladi, öq-dorisi tugasa Aerodromga qaytib qayta qurollanadi; har Aerodromda 4 ta joy bor. Vertolyot esa erkin uçadi. Laboratoriya birliklari Tadqiqot markazidan keyin oçiladi. Ikkalasida: muhandis, vertolyot (Aerodrom), kemalar (suvdagi Kema zavodi).</p>
        <p><b>Koloniyalar:</b> Tezkor jangda fraksiyadan keyin koloniya tanlanadi, u Tadqiqot markazidan keyin bitta kuçli element oçadi (Kriyo tank, Dron tödasi, Dengiz qal'asi, Kvadrokopter, Gaubitsa bunkeri yoki Raketa yuk maşinasi). <b>Devor</b> sudrab çizib quriladi va faqat oğir qurollar bilan buziladi. ${TB.COLONIES.map((c) => `${TB.U.esc(c.name)} — ${TB.U.esc(c.desc.charAt(0).toLowerCase() + c.desc.slice(1))}`).join('. ')}.</p>
        <p><b>Telefonda:</b> bosiş — tanlaş yoki buyruq (yerga — yuriş, duşmanga — hujum). Bir barmoq bilan suriş — kamera, ikki barmoq — zoom, uzoq bosib suriş — ramka. Pastdagi tugmalar: Hammasi, Ramka, Hujum, ✕ (tanlovni bekor qiliş). Quriş panelida uzoq bosiş — bekor qiliş.</p>
        <p><b>Havo hujumi:</b> vertolyot, samolyot va Kvadrokopterga faqat havoga otadigan qurollar ura oladi: Kentavr-raketa, razvedka maşinasi, pulemyot minorasi, patrul kemasi, Dron tödasi, Raketa yuk maşinasi va Radar kreyseri.</p>
        <p><b>Ta'mir va davolaş:</b> Ta'mirlaş ustaxonasi yonidagi piyoda robotlar, texnika va vertolyotlar tez tiklanadi (biroz pul sarflanadi), texnika Texnika zavodi yonida ham sekinroq tiklanadi. Robotlar metall korpusli: öq va raketaga çidamliroq, elektromagnit zarbaga ojiz. Binolarni "Ta'mirlaş" tugmasi yoki Şar-muhandis bilan tiklang.</p>
        <p><b>Sotiş:</b> bino narxining yarmi (şikastiga qarab) qaytadi. Katta binodan bitta avtomatçi çiqadi, uning narxi qaytimdan uşlanadi. Fuqaro binolarini sotib bölmaydi.</p>
        <p><b>Veteranlik:</b> 3 ta yöq qiliş — veteran ★ (+25% zarar, 10% kam zarar oladi), 7 ta — elita ★★ (+50% zarar, 20% kam zarar oladi, özini tiklaydi).</p>
        <p>Quriş panelida: çap tugma — navbatga qöşiş (Shift — 5 ta), öng tugma — bekor qiliş. Bino tayyor bölgaç, uni bosib xaritaga joylang.</p>
      </div>
      <div class="menu row"><button data-go="back">Orqaga</button></div>`);
  }

  function showPause() {
    paused = true;
    overlay(`<h2>Pauza</h2>
      <div class="menu">
        <button data-go="resume" class="primary">Davom etiş</button>
        <button data-go="save">Saqlaş</button>
        <button data-go="load">Yuklaş</button>
        <button data-go="settings">Sozlamalar</button>
        <button data-go="help">Qöllanma</button>
        <button data-go="surrender" class="danger">Taslim böliş</button>
        <button data-go="quit">Asosiy menyu</button>
      </div>`);
    ui.back = showPause;
  }

  function showEnd(result, rec) {
    paused = true;
    const s = rec.stats;
    overlay(`<h1 class="title ${result}">${result === 'win' ? "ĞALABA!" : "MAĞLUBIYAT"}</h1>
      <div class="subtitle">${rec.mission ? `${TB.Campaign.get(rec.mission).title}: ${result === 'win' ? 'missiya bajarildi.' : rec.reason + '.'}`
        : result === 'win' ? TB.TEAMS[1].name + " tor-mor etildi." : "Bazangiz vayron qilindi."}</div>
      ${rec.mission && result === 'win' ? `<div class="center">${starsHtml({ easy: 1, normal: 2, hard: 3 }[rec.difficulty])}</div>` : ''}
      <div class="stats">
        <div class="stat"><div class="sv">${rec.score}</div><div class="sl">Ball</div></div>
        <div class="stat"><div class="sv">${TB.U.fmtTime(rec.duration)}</div><div class="sl">Vaqt</div></div>
        <div class="stat"><div class="sv">${s.unitsBuilt}</div><div class="sl">Tayyorlangan birlik</div></div>
        <div class="stat"><div class="sv">${s.unitsKilled}</div><div class="sl">Yöq qilingan duşman</div></div>
        <div class="stat"><div class="sv">${s.unitsLost}</div><div class="sl">Yöqotişlar</div></div>
        <div class="stat"><div class="sv">${s.buildingsDestroyed}</div><div class="sl">Vayron qilingan bino</div></div>
        <div class="stat"><div class="sv">$${Math.round(s.harvested)}</div><div class="sl">Yiğilgan ruda</div></div>
        <div class="stat"><div class="sv">${s.buildingsBuilt}</div><div class="sl">Qurilgan bino</div></div>
      </div>
      <div class="muted">Natija brauzer xotirasida saqlandi.</div>
      ${endButtons(result, rec)}`);
    ui.back = () => showEnd(result, rec);
  }

  function endButtons(result, rec) {
    if (!rec.mission) return `<div class="menu row"><button data-go="stats">Statistika</button><button data-go="newGame" class="primary">Tezkor jang</button><button data-go="quit">Asosiy menyu</button></div>`;
    const nx = result === 'win' ? TB.Campaign.next(rec.mission) : null;
    return `<div class="menu row"><button data-go="campaign">Kampaniya</button>
      <button data-go="retryMission" data-arg="${rec.mission}" ${nx ? '' : 'class="primary"'}>Qayta öynaş</button>
      ${nx ? `<button data-go="briefing" data-arg="${nx.id}" class="primary">Keyingi missiya</button>` : ''}
      <button data-go="quit">Asosiy menyu</button></div>`;
  }

  function resume() {
    if (!S || S.over) return;
    paused = false; hideOverlay();
  }

  const ACTIONS = {
    resume,
    newGame: showNewGame,
    campaign: showCampaign,
    briefing: showBriefing,
    startMission: (id) => {
      const m = TB.Campaign.get(id);
      startGame(TB.Game.newMission(m, campDiff));
      notify(`Missiya: ${m.title}`);
      (m.seq ? m.objectives.slice(0, 1) : m.objectives).forEach((o) => notify('Vazifa: ' + o.text));
    },
    retryMission: (id) => ACTIONS.startMission(id),
    load: showLoad,
    stats: showStats,
    settings: showSettings,
    help: showHelp,
    install: showInstall,
    doInstall: () => {
      const ev = window.TBInstall && TBInstall.prompt;
      if (!ev) return showInstall();
      ev.prompt();
      ev.userChoice.then((c) => { if (c.outcome === 'accepted') TBInstall.installed = true; TBInstall.prompt = null; showInstall(); }).catch(() => showInstall());
    },
    save: showSave,
    pause: showPause,
    back: () => (ui.back || showMain)(),
    quit: () => { autosave(); S = null; updateObjectives(); showMain(); },
    start: () => {
      const diff = document.querySelector('input[name=diff]:checked').value;
      // Tayyor xaritalar: raqam diapazondan chiqsa, halqa bo'ylab o'raladi
      const n = TB.MAPS.length;
      const mapId = ((((parseInt($('#ng-seed').value, 10) || 1) - 1) % n + n) % n) + 1;
      const faction = parseInt(document.querySelector('input[name=faction]:checked').value, 10) || 0;
      const colEl = document.querySelector('input[name=colony]:checked');
      startGame(TB.Game.newState({ mapId, difficulty: diff, faction, colony: colEl ? colEl.value : null }));
      notify(`Öyin boşlandi · ${TB.DIFFICULTY[diff].name}`);
      notify("Maslahat: avval Elektr stansiyasi, keyin Ruda zavodi quring");
    },
    loadSlot: (slot) => {
      const s = TB.Storage.load(slot);
      if (!s) { notify('Saqlaş topilmadi', 'warn'); return; }
      try {
        const st = TB.Game.deserialize(s.data);
        startGame(st, s.data.cam);
        notify("Öyin yuklandi");
      } catch (e) { console.error(e); notify("Saqlaşni öqib bölmadi", 'warn'); }
    },
    delSlot: (slot) => { if (confirm("Uşbu saqlaşni öçirasizmi?")) { TB.Storage.remove(slot); showLoad(); } },
    saveSlot: (slot) => {
      const ok = TB.Storage.save(slot, TB.Game.serialize(S, cam));
      notify(ok ? `Slot ${slot} ga saqlandi` : "Saqlab bölmadi: brauzer xotirasi tölgan", ok ? '' : 'warn');
      if (ok && TB.Storage.freed.length) notify("Joy böşatildi: " + TB.Storage.freed.join(', '), 'warn');
      showPause();
    },
    clearCampaign: () => { if (confirm("Kampaniyadagi barça yulduzlar va oçilgan missiyalar öçiriladi. Davom etasizmi?")) { TB.Campaign.reset(); notify("Kampaniya progressi tozalandi"); } },
    clearStats: () => { if (confirm("Barça statistika va tarix öçiriladi. Davom etasizmi?")) { TB.Storage.clearStats(); showStats(); } },
    surrender: () => { if (confirm("Rostdan ham taslim bölasizmi?")) { S.over = 'loss'; resume(); paused = false; } },
  };

  function startGame(state, camPos) {
    S = state;
    toggleRadar(false);
    ui.selected.clear(); ui.placing = null; ui.attackMove = false; ui.groups = {};
    TB.R.buildTerrain(S);
    TB.Game.computeVisibility(S);
    resize();
    if (camPos) { cam.x = camPos.x; cam.y = camPos.y; clampCam(); }
    else {
      const hq = S.entities.find((e) => e.owner === 0 && e.kind === 'hq') || S.entities.find((e) => e.owner === 0 && e.kind === 'mcv') || S.entities.find((e) => e.owner === 0);
      if (hq) centerOn(hq.x, hq.y);
    }
    for (let o = 0; o < 2; o++) S.cache[o].counts = E.ownedCounts(S, o);
    buildSidebar(); refreshSelInfo();
    const col = TB.colony(S.players[0].colony);
    $('#difftag').textContent = TB.DIFFICULTY[S.difficulty].name;
    $('#difftag').title = col ? `${col.name}: ${col.desc}` : '';
    autosaveT = 60;
    paused = false; hideOverlay();
    TB.Audio.init(); TB.Audio.startMusic();
  }

  function autosave() {
    if (!S || S.over) return;
    const ok = TB.Storage.save('auto', TB.Game.serialize(S, cam));
    if (!ok && !autosave.warned) { autosave.warned = true; notify("Avtosaqlaş işlamadi: brauzer xotirasi tölgan", 'warn'); }
    if (ok && TB.Storage.freed.length) notify("Joy böşatildi: " + TB.Storage.freed.join(', '), 'warn');
  }

  function endGame() {
    const result = S.over;
    const rec = {
      date: Date.now(), result, difficulty: S.difficulty, duration: Math.round(S.time), size: S.size, seed: S.seed,
      stats: Object.assign({}, S.players[0].stats), score: TB.Game.score(S, result),
    };
    if (S.mission) {
      rec.mission = S.mission.id; rec.reason = S.mission.failed || '';
      TB.Campaign.record(S.mission.id, S.difficulty, result, S.time);
      updateObjectives();
    }
    rec.stats.harvested = Math.round(rec.stats.harvested);
    TB.Storage.recordResult(rec);
    TB.Storage.remove('auto');
    TB.Audio.play(result === 'win' ? 'win' : 'lose');
    showEnd(result, rec);
  }

  function processEvents() {
    for (const ev of S.events) {
      if (ev.type === 'alert') { notify(ev.text, 'alert'); if (!ev.silent) TB.Audio.play('alert'); }
      else if (ev.type === 'ready') { notify(ev.text, 'good'); TB.Audio.play('ready'); }
      else if (ev.type === 'unit') { notify(ev.text); }
      else if (ev.type === 'warn') { notify(ev.text, 'warn'); TB.Audio.play('error'); }
    }
    S.events.length = 0;
  }

  // ---------- Asosiy tsikl ----------
  function resize() {
    const wrap = $('#viewport');
    canvas.width = wrap.clientWidth; canvas.height = wrap.clientHeight;
    if (S) clampCam();
  }

  function frame(ts) {
    const rawDt = (ts - lastFrame) / 1000 || 0;
    const dt = Math.min(0.1, rawDt);
    lastFrame = ts;
    realTime += dt;
    if (fpsBox) {
      const want = !!(settings.fps && S);
      if (want) fpsTick(rawDt);
      if (fpsBox.hidden === want) fpsBox.hidden = !want;
    }
    if (S) {
      if (!paused && !S.over) {
        // Kamera
        const sp = (900 * settings.scroll * dt) / zoom;
        if (keys.ArrowLeft) cam.x -= sp; if (keys.ArrowRight) cam.x += sp;
        if (keys.ArrowUp) cam.y -= sp; if (keys.ArrowDown) cam.y += sp;
        // O'ng tugmani bosib surish: bosilgan nuqtadan uzoqlashgan sari tezroq
        if (pan && pan.kind === 'right' && pan.moved) {
          const k = 5 * settings.scroll * dt / zoom;
          cam.x += (pan.x - pan.x0) * k; cam.y += (pan.y - pan.y0) * k;
        }
        // Ekran cheti: o'yin maydoni chetlari va oynaning o'zi chetlari (yon panel ustida ham); turgan sari tezlashadi
        let ex = 0, ey = 0;
        if (document.hasFocus() && !ui.drag && !pan && !isTouch() && !document.body.classList.contains('touch')) {
          const m = 14, wm = 6;
          if (ui.mouse.inside && ui.mouse.x >= 0) {
            if (ui.mouse.x < m) ex = -1; else if (ui.mouse.x > canvas.width - m) ex = 1;
            if (ui.mouse.y < m) ey = -1; else if (ui.mouse.y > canvas.height - m) ey = 1;
          }
          if (winMouse.inside && winMouse.x >= 0) {
            if (winMouse.x >= window.innerWidth - wm) ex = 1;
            if (winMouse.y <= wm - 1 && !ey) ey = -1; else if (winMouse.y >= window.innerHeight - wm && !ey) ey = 1;
          }
        }
        edgeT = ex || ey ? edgeT + dt : 0;
        const esp = sp * (1 + Math.min(1.5, edgeT * 1.2));
        cam.x += ex * esp; cam.y += ey * esp;
        clampCam();
        acc += dt;
        let steps = 0;
        while (acc >= TB.TICK && steps < 5) { TB.Game.step(S, TB.TICK); acc -= TB.TICK; steps++; }
        if (steps >= 5) acc = 0;
        processEvents();
        autosaveT -= dt;
        if (autosaveT <= 0) { autosaveT = 60; autosave(); }
        if (S.over) endGame();
      }
      const h = ui.mouse.inside ? pick(ui.mouse.x, ui.mouse.y) : null;
      ui.mouseWorld = toWorld(ui.mouse.x, ui.mouse.y);
      ui.hoverId = h ? h.id : 0;
      if (!ui.placing && !ui.attackMove && !ui.superTarget) {
        const own = ownUnitsSelected().length > 0;
        canvas.style.cursor = h && h.owner !== 0 && own ? CUR_ATK : h ? CUR_SEL : '';
      }
      // Kamera titrashi (superqurol portlashi)
      const dcam = { x: cam.x, y: cam.y };
      if (shakeAmt > 0.3) { dcam.x += (Math.random() - 0.5) * shakeAmt; dcam.y += (Math.random() - 0.5) * shakeAmt; shakeAmt *= Math.pow(0.05, dt); } else shakeAmt = 0;
      if (ui.superTarget) canvas.style.cursor = CUR_ATK;
      {
        if (zoom < 1) {
          // D > 1: kichraytirish (zoom 0.5 / 0.25)
          const D = Math.round(1 / zoom);
          if (!farCtx || farCtx.D !== D) farCtx = scaledCtx(g, D);
          g.save(); TB.R.draw(farCtx, S, dcam, ui, realTime, TB.R.PSC, 1); g.restore();
          g.setTransform(1, 0, 0, 1, 0, 0);
        } else {
          const U = Math.round(zoom / TB.R.PSC);
          const pw = Math.ceil(canvas.width / U), ph = Math.ceil(canvas.height / U);
          if (!pixCanvas) { pixCanvas = document.createElement('canvas'); pixCtx = pixCanvas.getContext('2d'); }
          if (pixCanvas.width !== pw || pixCanvas.height !== ph) { pixCanvas.width = pw; pixCanvas.height = ph; }
          TB.R.draw(pixCtx, S, dcam, ui, realTime, TB.R.PSC, U);
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.imageSmoothingEnabled = false;
          g.drawImage(pixCanvas, 0, 0, pw * U, ph * U);
        }
        TB.R.drawDragBox(g, ui);
      }
      uiT -= dt;
      if (uiT <= 0) { uiT = 0.15; updateSidebar(); if (ui.selected.size) refreshSelInfoLight(); }
      miniT -= dt;
      if (miniT <= 0) { miniT = 0.25; TB.R.drawMinimap(mg, S, cam, VW(), VH(), hasRadar()); }
      if (radarOpen) { bigT -= dt; if (bigT <= 0) { bigT = 0.2; TB.R.drawMinimap($('#bigradar').getContext('2d'), S, cam, VW(), VH(), hasRadar()); } }
    } else {
      g.fillStyle = TB.STYLE_I ? '#f2f0eb' : '#0b0f0b'; g.fillRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(frame);
  }

  // Tanlangan ob'ekt HP sini tez yangilash (butun panelni qayta chizmasdan)
  let lastSelKey = '';
  function refreshSelInfoLight() {
    const sel = selectedEntities();
    const key = sel.map((e) => e.id + ':' + Math.ceil(e.hp) + ':' + (e.repairing ? 1 : 0) + ':' + Math.floor(e.cargo || 0) + ':' + (e.garrison ? e.garrison.length : '') + ':' + e.owner + ':' + Math.floor((e.charge || 0) / 3)).join(',');
    if (key !== lastSelKey) { lastSelKey = key; refreshSelInfo(); }
  }

  let shakeAmt = 0;
  function shake(n) { shakeAmt = Math.max(shakeAmt, n); }

  function init() {
    canvas = $('#game'); g = canvas.getContext('2d');
    mini = $('#minimap'); mg = mini.getContext('2d');
    fpsBox = $('#fpsbox');
    TB.Audio.setVolume(settings.volume);
    TB.Audio.setMusic(settings.music);
    window.addEventListener('resize', resize);
    resize();
    setupInput();
    $('#btn-menu').onclick = () => { if (S) showPause(); };
    $('#superpanel').onclick = () => {
      if (!S || paused) return;
      const b = S.byId.get(+$('#superpanel').dataset.id);
      if (!b) return;
      const sw = TB.BUILDINGS[b.kind].superweapon;
      if (b.charge < sw.charge) { TB.Audio.play('error'); notify(sw.name + ' hali tayyor emas', 'warn'); return; }
      ui.superTarget = b.id; ui.placing = null; ui.attackMove = false;
      notify('Nişonni tanlang (öng tugma — bekor qiliş)', 'warn');
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });
    window.addEventListener('beforeunload', autosave);
    showMain();
    requestAnimationFrame(frame);
  }

  return { init, onScreen, notify, shake, centerOn, get state() { return S; }, get zoom() { return zoom; }, get settings() { return settings; }, cam, ui, ACTIONS, startGame };
})();

window.addEventListener('load', () => TB.UI.init());
