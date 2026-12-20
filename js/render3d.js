'use strict';
// 3D grafika: Kenney (kenney.nl, CC0) modellari + three.js.
// Proyeksiya 2D izometrik matematika bilan bir xil (TB.Iso), shuning uchun
// sichqoncha, tanlash va 2D ustki qatlam (HP, tuman, effektlar) o'zgarmaydi.
TB.R3 = (function () {
  const T = TB.TILE;
  const H = TB.U.hash;
  const HALF_PI = Math.PI / 2;
  let renderer = null, scene = null, camera = null, sun = null, hemi = null, glCanvas = null;
  let ready = false, failed = false, loading = false;
  // Kenney modellari (1.3 MB) faqat "3D modellar (Kenney)" uslubi tanlanganda yuklanadi
  let kenneyReady = false, kenneyRequested = false;
  function ensureKenney() {
    if (kenneyReady || loading) return;
    if (TB.MODELS3D) { loadModels(); return; }
    if (kenneyRequested) return;
    kenneyRequested = true;
    loading = true;
    const s = document.createElement('script');
    s.src = 'js/assets3d.js';
    s.onload = () => { loading = false; if (TB.MODELS3D) loadModels(); };
    s.onerror = () => { loading = false; console.warn('assets3d.js yuklanmadi'); };
    document.head.appendChild(s);
  }
  const models = {};
  let world = null, curS = null;
  const objs = new Map();
  let treeGroup = null, oreGroup = null, oreMesh = [], oreCap = 0, waterMat = null;
  let exploredCount = -1, oreT = 0, ghost = null, ghostKind = null;
  const teamMats = new Map();

  // ---------- Modellar ----------
  const BSPEC = {
    hq: [{ m: 'hangar_largeA', fit: 88, x: -10, rot: HALF_PI }, { m: 'satelliteDish', fit: 26, x: 34, y: 30 }, { m: 'machine_wireless', fit: 18, x: 36, y: -30 }],
    power: [{ m: 'machine_generatorLarge', fit: 50, x: -4 }, { m: 'chimney_detailed', fit: 16, x: 22, y: 20 }],
    refinery: [{ m: 'platform_large', fit: 94 }, { m: 'machine_barrelLarge', fit: 46, x: -16, y: -14, z: 3 }, { m: 'structure_closed', fit: 30, x: 24, y: 22, z: 3 }, { m: 'barrels', fit: 22, x: 28, y: -26, z: 3 }],
    barracks: [{ m: 'hangar_roundA', fit: 62 }],
    factory: [{ m: 'hangar_largeB', fit: 92, rot: HALF_PI }],
    radar: [{ m: 'platform_large', fit: 62 }, { m: 'satelliteDish_large', fit: 50, z: 3 }],
    turret: [{ m: 'turret_single', fit: 30, turretNode: true }],
    cannon: [{ m: 'turret_double', fit: 32, turretNode: true }],
    tech: [{ m: 'hangar_roundGlass', fit: 62 }],
    airfield: [{ m: 'platform_large', fit: 64 }, { m: 'craft_speederD', fit: 34, z: 3, rot: 0.6 }],
    shipyard: [{ m: 'platform_large', fit: 94, z: 2 }, { m: 'gate_simple', fit: 64, z: 5 }, { m: 'machine_wireless', fit: 20, x: 34, y: 34, z: 5 }],
    orbital: [{ m: 'platform_large', fit: 62 }, { m: 'satelliteDish_detailed', fit: 54, z: 3 }],
    missile: [{ m: 'platform_large', fit: 62 }, { m: 'rocket_baseA', fit: 34, z: 3 }, { m: 'rocket_fuelA', fit: 18.9, onTop: true }, { m: 'rocket_topA', fit: 18.9, onTop: true }],
    house: [{ m: 'hangar_smallB', fit: 56 }, { m: 'barrels', fit: 16, x: 24, y: 24 }],
  };
  const USPEC = {
    infantry0: [{ m: 'astronautA', fit: 13 }],
    infantry1: [{ m: 'astronautB', fit: 13 }],
    scout: [{ m: 'craft_racer', fit: 26 }],
    ltank: [{ m: 'rover', fit: 22 }, { m: 'weapon_gun', fit: 15, onTop: true, sink: 4, turret: true }],
    htank: [{ m: 'craft_cargoB', fit: 30 }, { m: 'turret_double', fit: 20, onTop: true, sink: 3, turret: true }],
    laser: [{ m: 'craft_speederB', fit: 28 }, { m: 'weapon_rifle', fit: 17, onTop: true, sink: 3, turret: true }],
    flame: [{ m: 'craft_speederC', fit: 28 }, { m: 'weapon_gun', fit: 14, onTop: true, sink: 3, turret: true }],
    arty: [{ m: 'rover', fit: 26 }, { m: 'rocket_sidesA', fit: 14, onTop: true, sink: 4, turret: true }],
    harvester: [{ m: 'craft_miner', fit: 32 }],
    mcv: [{ m: 'craft_cargoA', fit: 38 }],
    heli: [{ m: 'craft_speederD', fit: 34 }],
    gunboat: [{ m: 'boat-speed-a', fit: 30, keepOrigin: true }],
    destroyer: [{ m: 'boat-tug-b', fit: 42, keepOrigin: true }, { m: 'turret_single', fit: 14, x: 10, z: 7, turret: true }],
  };
  // Ikki uslub: 'kenney' (Kenney CC0 modellari) va 'sketch' (o'z harbiy modellarimiz + qo'lda chizilgan effekt)
  let style = 'kenney', worldStyle = null;
  const NAT = {
    kenney: { trees: ['tree_pineRoundA', 'tree_pineRoundC', 'tree_default', 'tree_oak', 'tree_detailed', 'tree_default'], rocks: ['rock_largeA', 'rock_largeB', 'rock_largeC', 'rock_tallA', 'rock_tallB'], bush: 'plant_bush', small: 'rock_smallA', ore: 'rock_crystals', well: [{ m: 'crater', fit: 44 }, { m: 'rock_crystalsLargeA', fit: 22, z: 1 }] },
    sketch: { trees: ['mil_pine', 'mil_oak', 'mil_pine', 'mil_oak', 'mil_pine', 'mil_pine'], rocks: ['mil_rockA', 'mil_rockB', 'mil_rockA'], bush: 'mil_bush', small: 'mil_rockB', ore: 'mil_ore', well: [{ m: 'mil_crater', fit: 46 }] },
  };
  NAT.realistic = NAT.sketch;
  const isMil = () => style !== 'kenney';
  const nat = () => NAT[style];
  let milMode = null;
  function registerMil() {
    if (!TB.MIL) return;
    TB.MIL.setMode(style === 'realistic' ? 'pbr' : 'toon');
    if (milMode === TB.MIL.mode) return;
    milMode = TB.MIL.mode;
    const n = TB.MIL.nature();
    for (const [k, root] of Object.entries(n)) {
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      models['mil_' + k] = { root, norm: new THREE.Matrix4(), h: box.max.z };
    }
  }

  function b64ToBuf(b64) {
    const s = atob(b64), n = s.length, u = new Uint8Array(n);
    for (let i = 0; i < n; i++) u[i] = s.charCodeAt(i);
    return u.buffer;
  }

  // Tabiat to'plamining stillashtirilgan ranglarini tabiiyroq ranglarga almashtirish
  const RECOLOR = [
    [/^leafsDark/i, '#3d7429'], [/^leafs/i, '#5c9636'], [/^woodBark|^wood/i, '#6b4a30'],
    [/^rockDark/i, '#6f6b63'], [/^rock/i, '#99948a'], [/^stone/i, '#a39f96'], [/^dirt/i, '#86694a'], [/^grass/i, '#6a9a3c'],
  ];
  const lamberts = new Map();
  function toLambert(m, kit) {
    if (lamberts.has(m.uuid)) return lamberts.get(m.uuid);
    let color = m.color;
    if (kit === 'nature' || kit === 'space') {
      const r = RECOLOR.find(([re]) => re.test(m.name || ''));
      if (r) color = new THREE.Color(r[1]).convertSRGBToLinear();
    }
    const l = new THREE.MeshLambertMaterial({ color, map: m.map || null, vertexColors: m.vertexColors, side: m.side });
    l.name = m.name;
    lamberts.set(m.uuid, l);
    return l;
  }

  function prep(name, gscene) {
    const root = new THREE.Group();
    gscene.rotation.x = HALF_PI; // glTF Y-yuqori -> o'yin Z-yuqori
    root.add(gscene);
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      const kit = TB.MODELS3D.kit[name];
      o.material = Array.isArray(o.material) ? o.material.map((m) => toLambert(m, kit)) : toLambert(o.material, kit);
    });
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const ext = Math.max(size.x, size.y) || 1;
    const keep = TB.MODELS3D.kit[name] === 'watercraft';
    const norm = new THREE.Matrix4().makeScale(1 / ext, 1 / ext, 1 / ext)
      .multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, keep ? 0 : -box.min.z));
    models[name] = { root, norm, h: (keep ? box.max.z : size.z) / ext };
  }

  function loadModels() {
    loading = true;
    const names = Object.keys(TB.MODELS3D.glb);
    let left = names.length;
    const done = () => { if (--left === 0) { kenneyReady = true; loading = false; curS = null; } };
    const loaders = {};
    for (const n of names) {
      const kit = TB.MODELS3D.kit[n];
      if (!loaders[kit]) {
        const mgr = new THREE.LoadingManager();
        const tex = TB.MODELS3D.tex[kit];
        mgr.setURLModifier((url) => (tex && /colormap\.png$/.test(url) ? tex : url));
        loaders[kit] = new THREE.GLTFLoader(mgr);
      }
      try {
        loaders[kit].parse(b64ToBuf(TB.MODELS3D.glb[n]), '', (gltf) => { prep(n, gltf.scene); done(); }, (err) => { console.warn('model', n, err); done(); });
      } catch (err) { console.warn('model', n, err); done(); }
    }
  }

  // ---------- Quaternius (CC0) modellari: realistik uslub uchun ----------
  // tur -> [model, uzunlik pikselda]; tanklar -X ga qaraydi, minora va to'p alohida tugunlar
  const QSPEC = {
    ltank: ['q_tank1', 34], htank: ['q_tank3', 40], arty: ['q_tank4', 42], flame: ['q_tank2', 36],
  };
  const QHOUSES = ['q_house1', 'q_house2', 'q_house3', 'q_house4'];
  const qmodels = {};
  function loadQModels() {
    if (!TB.QMODELS) return;
    const loader = new THREE.GLTFLoader();
    const names = Object.keys(TB.QMODELS);
    let left = names.length;
    // Yuklanib bo'lgach sahnani qayta quramiz, oldin yaratilgan ob'ektlar ham yangi modelga o'tadi
    const done = () => { if (--left === 0) curS = null; };
    for (const n of names) {
      try {
        loader.parse(b64ToBuf(TB.QMODELS[n]), '', (gltf) => {
          const root = new THREE.Group();
          gltf.scene.rotation.x = HALF_PI;
          root.add(gltf.scene);
          root.updateMatrixWorld(true);
          root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
          const box = new THREE.Box3().setFromObject(root);
          const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
          qmodels[n] = { root, box, size, c };
          done();
        }, (err) => { console.warn('qmodel', n, err); done(); });
      } catch (err) { console.warn('qmodel', n, err); done(); }
    }
  }
  const qMats = new Map();
  function qTeamMat(m, hex) {
    const k = /^Main(_Light|_Dark)?$/.exec(m.name);
    if (!k) return m;
    const key = m.uuid + hex;
    let t = qMats.get(key);
    if (!t) {
      const f = k[1] === '_Light' ? 0.75 : k[1] === '_Dark' ? 0.35 : 0.55;
      const col = new THREE.Color(hex).convertSRGBToLinear().multiplyScalar(f);
      t = new THREE.MeshPhysicalMaterial({ color: col, metalness: 0.35, roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.35 });
      qMats.set(key, t);
    }
    return t;
  }
  function makeQ(name, len, hex, isTank) {
    const m = qmodels[name];
    if (!m) return null;
    const g = new THREE.Group();
    const body = new THREE.Group();
    const inner = m.root.clone(true);
    const k = len / Math.max(m.size.x, m.size.y);
    inner.position.set(-m.c.x, -m.c.y, -m.box.min.z);
    body.add(inner);
    body.scale.setScalar(k);
    if (isTank) body.rotation.z = Math.PI; // model -X ga qaraydi, o'yinda +X
    g.add(body);
    if (hex) inner.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((x) => qTeamMat(x, hex)) : qTeamMat(o.material, hex); });
    let turret = null;
    if (isTank) {
      g.updateMatrixWorld(true);
      const parts = [];
      inner.traverse((o) => { if (/^Tank_(Gun|Turret)$/.test(o.name)) parts.push(o); });
      const gun = parts.find((o) => o.name === 'Tank_Gun');
      if (gun) {
        // Aylanish markazi: to'pning orqa uchi (minora o'rtasi atrofida)
        const gb = new THREE.Box3().setFromObject(gun);
        const p = gb.getCenter(new THREE.Vector3());
        p.x = gb.min.x + (gb.max.x - gb.min.x) * 0.12;
        g.worldToLocal(p);
        turret = new THREE.Group();
        turret.position.set(p.x, p.y, 0);
        g.add(turret);
        turret.updateMatrixWorld(true);
        for (const o of parts) turret.attach(o);
      }
    }
    return { g, turret };
  }
  function makeQEntity(e, hex) {
    if (style !== 'realistic') return null;
    if (e.t === 'u' && QSPEC[e.kind]) { const [n, len] = QSPEC[e.kind]; return makeQ(n, len, hex, true); }
    if (e.t === 'b' && e.kind === 'house') return makeQ(QHOUSES[e.id % QHOUSES.length], TB.BUILDINGS.house.w * T * 0.9, null, false);
    return null;
  }

  function init(viewport) {
    if (renderer || failed) return;
    if (!window.THREE || !THREE.GLTFLoader || !TB.MIL) { failed = true; return; }
    glCanvas = document.createElement('canvas');
    glCanvas.id = 'gl';
    viewport.insertBefore(glCanvas, viewport.firstChild);
    try {
      renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true });
    } catch (err) { console.warn('WebGL', err); failed = true; glCanvas.remove(); return; }
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x05070a);
    scene = new THREE.Scene();
    // Haqiqiy ortografik kamera: izometrik proyeksiya = 30° balandlikdagi ortografik ko'rinish
    // + z o'qi bo'yicha sqrt(2/3) siqilish. Ko'rinish matritsasi to'g'ri bo'lgani uchun
    // metall akslari va spekulyar yorug'lik to'g'ri hisoblanadi.
    camera = new THREE.OrthographicCamera();
    camera.matrixAutoUpdate = false;
    {
      const s = Math.sqrt(2 / 3), q = Math.SQRT1_2;
      const V = new THREE.Matrix4().set(
        q, q, 0, 0,
        -0.5 * q, 0.5 * q, q, 0,
        1 / (2 * s), -1 / (2 * s), s / 2, 0,
        0, 0, 0, 1,
      );
      camera.matrix.copy(V).invert();
      camera.matrixWorld.copy(camera.matrix);
      camera.matrixWorldInverse.copy(V);
    }
    hemi = new THREE.HemisphereLight(0xe8f2ff, 0x6a5a40, 0.9);
    hemi.position.set(0, 0, 1);
    sun = new THREE.DirectionalLight(0xfff0d8, 1.15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.6;
    scene.add(hemi, sun, sun.target);
    ready = true;
    loadQModels();
    loadPhotoTextures();
  }

  // ---------- Jamoa rangi ----------
  function teamMat(m, hex) {
    const key = m.uuid + hex;
    let t = teamMats.get(key);
    if (!t) { t = m.clone(); t.color = new THREE.Color(hex).convertSRGBToLinear(); teamMats.set(key, t); }
    return t;
  }
  function tint(obj, hex) {
    obj.traverse((o) => {
      if (o.isMesh && o.material && !Array.isArray(o.material) && /^metalRed$/.test(o.material.name)) o.material = teamMat(o.material, hex);
    });
  }

  function makePart(spec, topZ) {
    const m = models[spec.m];
    if (!m) return null;
    const inner = m.root.clone(true);
    const nrm = new THREE.Group();
    nrm.matrixAutoUpdate = false; nrm.matrix.copy(m.norm);
    nrm.add(inner);
    const p = new THREE.Group();
    p.add(nrm);
    const sz = spec.sz || 1;
    p.scale.set(spec.fit, spec.fit, spec.fit * sz);
    const z = spec.onTop ? topZ - (spec.sink || 0) : spec.z || 0;
    p.position.set(spec.x || 0, spec.y || 0, z);
    if (spec.rot) p.rotation.z = spec.rot;
    p.userData.top = z + m.h * spec.fit * sz;
    if (spec.turretNode) {
      inner.traverse((o) => { if (!p.userData.tnode && o.name === 'turret') p.userData.tnode = o; });
      if (p.userData.tnode) p.userData.tbase = p.userData.tnode.rotation.y;
    }
    return p;
  }

  function build(spec, hex) {
    const g = new THREE.Group();
    let top = 0, turret = null, tnode = null;
    for (const s of spec) {
      const p = makePart(s, top);
      if (!p) continue;
      if (!s.onTop || s.turret) top = Math.max(top, p.userData.top);
      else top = p.userData.top;
      if (s.turret) turret = p;
      if (p.userData.tnode) tnode = p;
      g.add(p);
    }
    if (hex) tint(g, hex);
    return { g, turret, tnode };
  }

  function makeEntity(e) {
    const tm = TB.TEAMS[e.owner] || TB.NEUTRAL;
    if (isMil()) {
      const q = makeQEntity(e, tm.color);
      if (q) { q.owner = e.owner; q.mil = true; return q; }
      const o = e.t === 'b' ? TB.MIL.building(e.kind, tm.color) : TB.MIL.unit(e.kind, tm.color);
      o.mil = true; o.owner = e.owner;
      if (o.limbs) { o.px = e.x; o.py = e.y; o.swing = 0; }
      if (e.t === 'b' && e.kind === 'radar') { o.spin = o.tnode; o.tnode = null; }
      return o;
    }
    let spec;
    if (e.t === 'b') spec = BSPEC[e.kind];
    else {
      const d = TB.UNITS[e.kind];
      spec = d.infantry ? USPEC['infantry' + (TB.FACTIONS.indexOf(tm) === 1 ? 1 : 0)] : USPEC[e.kind];
    }
    const o = build(spec || [{ m: 'barrels', fit: 20 }], tm.color);
    o.owner = e.owner;
    if (e.t === 'u' && TB.UNITS[e.kind].infantry) {
      if (e.kind === 'engineer') tint(o.g, '#f0d040');
      // Yurish animatsiyasi uchun qo'l-oyoqlar
      o.limbs = [];
      o.g.traverse((n) => {
        const m = /^(arm|leg)(Left|Right)$/.exec(n.name);
        if (m) o.limbs.push({ n, base: n.rotation.x, s: (m[1] === 'arm' ? -1 : 1) * (m[2] === 'Left' ? 1 : -1) });
      });
      o.px = e.x; o.py = e.y; o.swing = 0;
    }
    return o;
  }

  // ---------- Kamera ----------
  function setCamera(S, cam, zoom, vw, vh) {
    const a = (2 * zoom) / vw, b = (2 * zoom) / vh;
    const dmin = -3000, R = (S.W + S.H) * T + 6000;
    const c = -2 / R, d = 1 + (2 * dmin) / R;
    // O'yin dunyosi (x sharq, y janub, z yuqori) chap qo'lli, shuning uchun
    // sahna y o'qi bo'yicha ko'zgulangan (world.scale.y = -1) va bu yerda y -> -y.
    camera.projectionMatrix.set(
      a, a, 0, -a * cam.x - 1,
      -b / 2, b / 2, b, b * cam.y + 1,
      c, -c, c, d,
      0, 0, 0, 1,
    );
    camera.projectionMatrix.multiply(camera.matrix);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // Quyosh soyasi ko'rinadigan hududni qoplasin
    const VW = vw / zoom, VH = vh / zoom;
    const [cx, cy] = TB.Iso.toWorld(cam.x + VW / 2, cam.y + VH / 2);
    const r = Math.max(VW, VH) * 0.75 + 120;
    const sc = sun.shadow.camera;
    if (Math.abs(sc.right - r) > 1) {
      sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 50; sc.far = 4000;
      sc.updateProjectionMatrix();
    }
    sun.target.position.set(cx, -cy, 0);
    sun.position.set(cx - 700, -(cy - 1050), 1500);
  }

  // ---------- Realistik uslub uchun teksturalar ----------
  let detail = null, wnorm = null, env = null, foamMat = null;
  function noiseCanvas(N, seed, oct) {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    const val = new Float32Array(N * N);
    const smooth = (x, y, f, sd) => {
      const fx = x * f / N, fy = y * f / N, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const h = (a, b) => H(((a % f) + f) % f, ((b % f) + f) % f, sd);
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      return (h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy;
    };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0, a = 1, t = 0;
      for (const f of oct) { v += smooth(x, y, f, seed + f) * a; t += a; a *= 0.55; }
      val[y * N + x] = v / t;
    }
    return { c, g, img, d, val };
  }
  // O't/qum detal teksturasi (rang vertex ranglaridan, bu yerda yorqinlik o'zgarishi)
  function detailTex() {
    if (detail) return detail;
    const N = 256, n = noiseCanvas(N, 610, [4, 16, 64]);
    for (let i = 0; i < N * N; i++) {
      const v = 0.72 + n.val[i] * 0.36 + (H(i % N, (i / N) | 0, 611) - 0.5) * 0.18;
      n.d[i * 4] = n.d[i * 4 + 1] = n.d[i * 4 + 2] = Math.max(0, Math.min(255, v * 235)); n.d[i * 4 + 3] = 255;
    }
    n.g.putImageData(n.img, 0, 0);
    // o't poyalari
    for (let k = 0; k < 1400; k++) {
      const x = H(k, 1, 612) * N, y = H(k, 2, 613) * N, l = 2 + H(k, 3, 614) * 4;
      n.g.strokeStyle = H(k, 4, 615) < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)';
      n.g.beginPath(); n.g.moveTo(x, y); n.g.lineTo(x + (H(k, 5, 616) - 0.5) * 2, y - l); n.g.stroke();
    }
    detail = new THREE.CanvasTexture(n.c);
    detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
    detail.encoding = THREE.sRGBEncoding;
    detail.anisotropy = 4;
    return detail;
  }
  // Suv to'lqinlari uchun normal xarita
  function waterNormals() {
    if (wnorm) return wnorm;
    const N = 256, n = noiseCanvas(N, 620, [8, 16, 32]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const hx = n.val[y * N + ((x + 1) % N)] - n.val[y * N + ((x + N - 1) % N)];
      const hy = n.val[((y + 1) % N) * N + x] - n.val[((y + N - 1) % N) * N + x];
      const nx = -hx * 6, ny = -hy * 6, nz = 1, l = Math.hypot(nx, ny, nz);
      const i = (y * N + x) * 4;
      n.d[i] = (nx / l * 0.5 + 0.5) * 255; n.d[i + 1] = (ny / l * 0.5 + 0.5) * 255; n.d[i + 2] = (nz / l * 0.5 + 0.5) * 255; n.d[i + 3] = 255;
    }
    n.g.putImageData(n.img, 0, 0);
    wnorm = new THREE.CanvasTexture(n.c);
    wnorm.wrapS = wnorm.wrapT = THREE.RepeatWrapping;
    return wnorm;
  }
  // Poly Haven fototeksturalari (yer) va osmon panoramasi
  const ptex = {};
  let skyImg = null;
  function loadPhotoTextures() {
    if (!TB.TEXTURES) return;
    const L = new THREE.TextureLoader();
    for (const k of ['grass', 'sand', 'rock']) {
      if (!TB.TEXTURES[k]) continue;
      const t = L.load(TB.TEXTURES[k]);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 8;
      ptex[k] = t;
    }
    if (TB.TEXTURES.sky) {
      const im = new Image();
      im.onload = () => {
        skyImg = im;
        if (env && env !== genv) env.dispose();
        env = null;
        if (scene && style === 'realistic') scene.environment = envMap();
      };
      im.src = TB.TEXTURES.sky;
    }
  }
  // Yer materiali: uch fototeksturani (o't, qum, qoya) uchlardagi og'irliklar bo'yicha aralashtiradi.
  // Teksturalar o'rtacha kulrangga keltirilgan, rang vertex ranglaridan (o'yin palitrasi) keladi.
  function photoGround() {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: ptex.grass, roughness: 0.95, metalness: 0 });
    m.color.setScalar(1.9);
    m.onBeforeCompile = (sh) => {
      sh.uniforms.tSand = { value: ptex.sand };
      sh.uniforms.tRock = { value: ptex.rock };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 splat;\nvarying vec3 vSplat;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = splat;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D tSand;\nuniform sampler2D tRock;\nvarying vec3 vSplat;')
        .replace('#include <map_fragment>', `
          vec3 cg = texture2D(map, vUv * 0.42).rgb;
          vec3 cs = texture2D(tSand, vUv * 0.55).rgb;
          vec3 cr = texture2D(tRock, vUv * 0.35).rgb;
          vec3 w = vSplat;
          // chegaralar tekstura yorqinligi bo'yicha notekis o'tadi
          w *= vec3(0.6 + dot(cg, vec3(0.33)), 0.6 + dot(cs, vec3(0.33)), 0.6 + dot(cr, vec3(0.33)));
          w = pow(w, vec3(3.0));
          w /= max(1e-4, w.x + w.y + w.z);
          diffuseColor.rgb *= cg * w.x + cs * w.y + cr * w.z;`);
    };
    return m;
  }

  // Osmon gradientidan (yoki Poly Haven panoramasidan) atrof-muhit aksi (metall va suv uchun)
  function envMap() {
    if (env) return env;
    if (skyImg) {
      const s = new THREE.Scene();
      const geo = new THREE.SphereGeometry(100, 32, 16);
      const st = new THREE.Texture(skyImg); st.needsUpdate = true; st.encoding = THREE.sRGBEncoding;
      const sky = new THREE.Mesh(geo.clone(), new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide, color: new THREE.Color(0.42, 0.46, 0.55) }));
      sky.geometry.rotateX(Math.PI / 2);
      s.add(sky);
      const sunM = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.6, 4.6) }));
      sunM.position.set(-38, 56, 68); s.add(sunM);
      const pm = new THREE.PMREMGenerator(renderer);
      env = pm.fromScene(s, 0.02).texture;
      pm.dispose(); st.dispose();
      return env;
    }
    return gradEnv();
  }
  let genv = null;
  function gradEnv() {
    if (genv) return genv;
    const s = new THREE.Scene();
    const geo = new THREE.SphereGeometry(100, 32, 16);
    geo.rotateX(Math.PI / 2);
    const cols = [], p = geo.attributes.position, c = new THREE.Color();
    const top = new THREE.Color('#2f62a0'), hor = new THREE.Color('#9fb3c4'), gnd = new THREE.Color('#4a4434');
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i) / 100;
      if (z > 0) c.copy(hor).lerp(top, Math.pow(z, 0.6)); else c.copy(hor).lerp(gnd, Math.min(1, -z * 3));
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sunM = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.6, 4.6) }));
    sunM.position.set(-38, 56, 68); s.add(sunM);
    const pm = new THREE.PMREMGenerator(renderer);
    genv = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return genv;
  }
  // Qirg'oq ko'piklari: suv kataklarining quruqlikka tegib turgan chetlari bo'ylab
  function makeFoam(S) {
    const K = 8, W = S.W, Hh = S.H;
    const c = document.createElement('canvas'); c.width = W * K; c.height = Hh * K;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, c.width, c.height);
    const isW = (x, y) => x < 0 || y < 0 || x >= W || y >= Hh || S.terrain[y * W + x] === 2;
    g.fillStyle = '#ffffff';
    g.filter = 'blur(3px)';
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      if (!isW(x, y)) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (!isW(x + dx, y + dy)) { near = true; break; }
      if (!near) continue;
      for (let k = 0; k < 6; k++) {
        g.globalAlpha = 0.25 + H(x, y, 700 + k) * 0.35;
        g.beginPath(); g.arc((x + H(x, y, 710 + k)) * K, (y + H(x, y, 720 + k)) * K, 2 + H(x, y, 730 + k) * 4, 0, 7); g.fill();
      }
    }
    g.globalAlpha = 1; g.filter = 'none';
    const tex = new THREE.CanvasTexture(c);
    tex.flipY = false;
    tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; // mipmap ko'pikni keng oq dog'ga aylantiradi
    // alphaMap yashil kanalni o'qiydi, kanvasda esa shaffof piksellarning rangi ham oq bo'lishi mumkin:
    // shuning uchun shaffoflik teksturaning o'z alfa kanalidan olinadi
    foamMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, transparent: true, depthWrite: false, roughness: 0.9, opacity: 0.4 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W * T, Hh * T), foamMat);
    m.position.set((W * T) / 2, (Hh * T) / 2, -2.6);
    m.userData.own = true; m.frustumCulled = false;
    return m;
  }

  // ---------- Xarita ----------
  function col(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
  const TCOLS = {
    kenney: [col('#7dab4c'), col('#d6c088'), col('#4f6f5c'), col('#8c8474'), col('#5f8f3a')],
    sketch: [col('#a7b27a'), col('#ddcfa6'), col('#7c8e88'), col('#a39b8c'), col('#93a06a')],
    realistic: [col('#4e8227'), col('#d8bd84'), col('#2f5656'), col('#857d6e'), col('#3f6e22')],
  };
  const WET_SAND = col('#b39766');
  let TCOL = TCOLS.kenney;

  function vertHeight(S, vx, vy) {
    let w = 0, r = 0, n = 0;
    for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
      const x = vx + dx, y = vy + dy;
      if (x < 0 || y < 0 || x >= S.W || y >= S.H) continue;
      const t = S.terrain[y * S.W + x];
      n++; if (t === 2) w++; else if (t === 3) r++;
    }
    const nz = H(vx, vy, 301);
    if (w === n && n) return -14 - nz * 4;
    if (w) return -5;
    if (r === n && n) return 14 + nz * 14;
    if (r) return 3 + nz * 3;
    return nz * 1.6;
  }

  function buildWorld(S) {
    if (world) {
      scene.remove(world);
      world.traverse((o) => { if (o.isMesh && o.userData.own) { o.geometry.dispose(); } });
    }
    objs.clear();
    scorches.clear();
    foamMat = null;
    TCOL = TCOLS[style]; worldStyle = style;
    if (isMil()) registerMil();
    scene.environment = style === 'realistic' ? envMap() : null;
    renderer.toneMapping = style === 'realistic' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    sun.intensity = style === 'realistic' ? 1.7 : 1.15;
    hemi.intensity = style === 'realistic' ? 0.24 : 0.9;
    world = new THREE.Group();
    world.scale.y = -1;
    scene.add(world);
    curS = S;
    exploredCount = -1; oreT = 0; ghost = null; ghostKind = null;

    // Yer: past poligonli, uchlar rangi atrofdagi kataklardan aralashtiriladi
    const W = S.W, Hh = S.H, VW = W + 1;
    const pos = new Float32Array(VW * (Hh + 1) * 3), colr = new Float32Array(VW * (Hh + 1) * 3);
    const tmp = new THREE.Color();
    for (let vy = 0; vy <= Hh; vy++) for (let vx = 0; vx <= W; vx++) {
      const i = (vy * VW + vx) * 3;
      const jx = vx > 0 && vx < W ? (H(vx, vy, 311) - 0.5) * 8 : 0, jy = vy > 0 && vy < Hh ? (H(vx, vy, 313) - 0.5) * 8 : 0;
      pos[i] = vx * T + jx; pos[i + 1] = vy * T + jy; pos[i + 2] = vertHeight(S, vx, vy);
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
        const x = vx + dx, y = vy + dy;
        if (x < 0 || y < 0 || x >= W || y >= Hh) continue;
        const c = TCOL[S.terrain[y * W + x]];
        r += c.r; g += c.g; b += c.b; n++;
      }
      const v = 0.9 + H(vx, vy, 317) * 0.18;
      tmp.setRGB((r / n) * v, (g / n) * v, (b / n) * v * 0.97);
      if (style === 'realistic' && pos[i + 2] === -5) tmp.lerp(WET_SAND, 0.6);
      if (pos[i + 2] < -4) tmp.multiplyScalar(0.7);
      colr[i] = tmp.r; colr[i + 1] = tmp.g; colr[i + 2] = tmp.b;
    }
    const idx = [];
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const a = y * VW + x, b = a + 1, c = a + VW, d = c + 1;
      if ((x + y) & 1) idx.push(a, b, c, b, d, c); else idx.push(a, b, d, a, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    let groundMat;
    if (style === 'realistic') {
      const uv = new Float32Array(VW * (Hh + 1) * 2);
      for (let k = 0; k < VW * (Hh + 1); k++) { uv[k * 2] = pos[k * 3] / (T * 2.5); uv[k * 2 + 1] = pos[k * 3 + 1] / (T * 2.5); }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      if (ptex.grass && ptex.sand && ptex.rock) {
        // Har bir uch uchun atrofdagi kataklar turidan o't/qum/qoya og'irliklari
        const sp = new Float32Array(VW * (Hh + 1) * 3);
        for (let vy = 0; vy <= Hh; vy++) for (let vx = 0; vx <= W; vx++) {
          const k = (vy * VW + vx) * 3;
          for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
            const x = vx + dx, y = vy + dy;
            if (x < 0 || y < 0 || x >= W || y >= Hh) continue;
            const t = S.terrain[y * W + x];
            if (t === TB.T.ROCK) sp[k + 2] += 1;
            else if (t === TB.T.SAND || t === TB.T.WATER) sp[k + 1] += 1;
            else sp[k] += 1;
          }
          if (sp[k] + sp[k + 1] + sp[k + 2] === 0) sp[k] = 1;
        }
        geo.setAttribute('splat', new THREE.BufferAttribute(sp, 3));
        groundMat = photoGround();
      } else groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: detailTex(), roughness: 0.95, metalness: 0 });
    } else groundMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const ground = new THREE.Mesh(geo, groundMat);
    ground.receiveShadow = true; ground.castShadow = true; ground.userData.own = true;
    ground.frustumCulled = false;
    world.add(ground);

    // Suv
    const wc = document.createElement('canvas'); wc.width = wc.height = 128;
    const wg = wc.getContext('2d');
    wg.fillStyle = style === 'sketch' ? '#7aa7bd' : '#3d86b8'; wg.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 90; k++) {
      wg.fillStyle = `rgba(220,240,255,${0.05 + H(k, 1, 330) * 0.18})`;
      wg.fillRect(H(k, 2, 331) * 128, H(k, 3, 332) * 128, 6 + H(k, 4, 333) * 18, 1.5);
    }
    const wtex = new THREE.CanvasTexture(wc);
    wtex.wrapS = wtex.wrapT = THREE.RepeatWrapping;
    wtex.repeat.set(W / 3, Hh / 3);
    wtex.encoding = THREE.sRGBEncoding;
    if (style === 'realistic') {
      const nt = waterNormals();
      nt.repeat.set(W / 4, Hh / 4);
      waterMat = new THREE.MeshPhysicalMaterial({ color: col('#0f5776'), roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.86, normalMap: nt, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.3 });
      waterMat.envMap = gradEnv(); // suvda osmon gradienti: bulutlar aksi suvni oqartirib yuboradi
      waterMat.map = null;
      world.add(makeFoam(S));
    } else waterMat = new THREE.MeshLambertMaterial({ map: wtex, transparent: true, opacity: 0.82 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(W * T, Hh * T), waterMat);
    water.position.set((W * T) / 2, (Hh * T) / 2, -3);
    water.receiveShadow = true; water.userData.own = true; water.frustumCulled = false;
    world.add(water);

    treeGroup = new THREE.Group(); world.add(treeGroup);
    oreGroup = new THREE.Group(); world.add(oreGroup);
    makeOre(S);

    // Ruda konlari (quduqlar)
    for (const w of S.wells) {
      const x = (w % W) * T + T / 2, y = ((w / W) | 0) * T + T / 2;
      const c = build(nat().well);
      if (style === 'kenney') goldify(c.g);
      c.g.position.set(x, y, 0);
      c.g.userData.tile = w;
      c.g.visible = false;
      world.add(c.g);
      objs.set('well' + w, { g: c.g, well: true });
    }
  }

  const goldMat = new Map();
  function goldDecor(mat) {
    if (Array.isArray(mat)) return mat;
    let m = goldMat.get(mat.uuid);
    if (!m) {
      m = mat.clone();
      if (/crystal/i.test(mat.name)) { m.color = col('#ffd23f'); m.emissive = col('#6a4400'); }
      else m.color = col('#8a6a2e');
      goldMat.set(mat.uuid, m);
    }
    return m;
  }
  function goldify(obj) { obj.traverse((o) => { if (o.isMesh) o.material = goldDecor(o.material); }); }

  // Bir modelning ko'p nusxasi (InstancedMesh)
  function instanced(name, mats, cap, decorate) {
    const m = models[name];
    const out = [];
    if (!m) return out;
    m.root.updateMatrixWorld(true);
    const tmp = new THREE.Matrix4();
    m.root.traverse((o) => {
      if (!o.isMesh) return;
      const rel = new THREE.Matrix4().multiplyMatrices(m.norm, o.matrixWorld);
      const mat = decorate ? decorate(o.material) : o.material;
      const im = new THREE.InstancedMesh(o.geometry, mat, Math.max(1, cap || mats.length));
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
      for (let i = 0; i < mats.length; i++) im.setMatrixAt(i, tmp.multiplyMatrices(mats[i], rel));
      im.count = mats.length;
      im.userData.rel = rel;
      out.push(im);
    });
    return out;
  }
  function place(x, y, z, rot, s, sz) {
    const m = new THREE.Matrix4().makeRotationZ(rot);
    m.scale(new THREE.Vector3(s, s, s * (sz || 1)));
    m.setPosition(x, y, z);
    return m;
  }

  function rebuildNature(S) {
    for (const im of treeGroup.children) im.dispose();
    treeGroup.clear();
    const W = S.W;
    const byModel = {};
    const add = (name, m) => (byModel[name] = byModel[name] || []).push(m);
    for (let y = 0; y < S.H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!S.explored[i]) continue;
      const t = S.terrain[i];
      if (t === 4) {
        const n = 1 + Math.floor(H(x, y, 70) * 2.2);
        for (let k = 0; k < n; k++) {
          const px = (x + 0.2 + H(x, y, 71 + k) * 0.6) * T, py = (y + 0.2 + H(x, y, 75 + k) * 0.6) * T;
          const s = 20 + H(x, y, 85 + k) * 10;
          add(nat().trees[Math.floor(H(x, y, 80 + k) * nat().trees.length)], place(px, py, 0, H(x, y, 87 + k) * 6.28, s, 0.8 + H(x, y, 88 + k) * 0.3));
        }
      } else if (t === 3) {
        const n = 1 + Math.floor(H(x, y, 50) * 1.6);
        for (let k = 0; k < n; k++) {
          const px = (x + 0.25 + H(x, y, 51 + k) * 0.5) * T, py = (y + 0.25 + H(x, y, 55 + k) * 0.5) * T;
          const s = 26 + H(x, y, 60 + k) * 18;
          add(nat().rocks[Math.floor(H(x, y, 52 + k) * nat().rocks.length)], place(px, py, 4, H(x, y, 57 + k) * 6.28, s, 0.9 + H(x, y, 58 + k) * 0.8));
        }
      } else if ((t === 0 || t === 1) && H(x, y, 90) < 0.035 && !S.ore[i]) {
        add(H(x, y, 91) < 0.5 ? nat().bush : nat().small, place((x + 0.5) * T, (y + 0.5) * T, 0, H(x, y, 92) * 6.28, 10 + H(x, y, 93) * 6));
      }
    }
    for (const [name, mats] of Object.entries(byModel)) for (const im of instanced(name, mats)) treeGroup.add(im);
  }

  function makeOre(S) {
    for (const im of oreGroup.children) im.dispose();
    oreGroup.clear();
    oreCap = 0;
    for (let i = 0; i < S.W * S.H; i++) if (S.ore[i] > 0) oreCap += 3;
    oreCap += 600;
    oreMesh = instanced(nat().ore, [], oreCap, style === 'kenney' ? goldDecor : null);
    for (const im of oreMesh) oreGroup.add(im);
  }
  function updateOre(S) {
    if (!oreMesh.length) return;
    const tmp = new THREE.Matrix4();
    let n = 0;
    for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) {
      const i = y * S.W + x, o = S.ore[i];
      if (o <= 0 || !S.explored[i]) continue;
      const c = Math.min(3, 1 + Math.floor(o / 140));
      for (let k = 0; k < c && n < oreCap; k++, n++) {
        const m = place((x + 0.2 + H(x, y, k + 90) * 0.6) * T, (y + 0.2 + H(x, y, k + 95) * 0.6) * T, 0, H(x, y, k + 97) * 6.28, 14 + Math.min(1, o / 300) * 10, style === 'sketch' ? 1 : 1.6);
        for (const im of oreMesh) im.setMatrixAt(n, tmp.multiplyMatrices(m, im.userData.rel));
      }
    }
    for (const im of oreMesh) { im.count = n; im.instanceMatrix.needsUpdate = true; }
  }

  // ---------- Ob'ektlar ----------
  function syncEntities(S, time) {
    for (const o of objs.values()) o.mark = false;
    for (const e of S.entities) {
      if (e.dead) continue;
      let o = objs.get(e.id);
      if (!o || o.owner !== e.owner) {
        if (o) world.remove(o.g);
        o = makeEntity(e);
        objs.set(e.id, o);
        world.add(o.g);
      }
      o.mark = true;
      const vis = TB.E.visibleToPlayer(S, e);
      o.g.visible = vis;
      if (!vis) continue;
      if (e.t === 'b') {
        o.g.position.set(e.x, e.y, TB.BUILDINGS[e.kind].naval ? -3 : 0);
        o.g.scale.z = 0.08 + 0.92 * Math.min(1, e.built);
        if (o.mil) { if (o.tnode) o.tnode.rotation.z = e.tdir; if (o.spin) o.spin.rotation.z = time * 0.6; }
        else if (o.tnode) { const n = o.tnode.userData.tnode; n.rotation.y = o.tnode.userData.tbase + e.tdir + HALF_PI; }
      } else {
        const d = TB.UNITS[e.kind];
        let z = 0;
        if (d.air) z = 40 + Math.sin(time * 2 + e.id) * 2;
        else if (d.naval) z = -3 + Math.sin(time * 2 + e.id) * 0.6;
        else if (d.infantry) z = Math.abs(Math.sin(e.anim * 2)) * 1.2;
        o.g.position.set(e.x, e.y, z);
        o.g.rotation.z = e.dir + (o.mil ? 0 : HALF_PI);
        if (o.rotor) o.rotor.rotation.z = time * 22;
        if (d.air) o.g.rotation.x = Math.sin(time * 1.7 + e.id) * 0.05;
        if (o.turret) o.turret.rotation.z = (e.tdir || e.dir) - e.dir;
        if (o.limbs) {
          const moving = Math.abs(e.x - o.px) + Math.abs(e.y - o.py) > 0.01;
          o.px = e.x; o.py = e.y;
          o.swing += ((moving ? 1 : 0) - o.swing) * 0.2;
          const a = Math.sin(e.anim * 2.2) * 0.75 * o.swing;
          for (const l of o.limbs) { if (o.mil) l.n.rotation.y = a * l.s; else l.n.rotation.x = l.base + a * l.s; }
        }
      }
    }
    for (const [id, o] of objs) {
      if (o.well) { o.g.visible = !!S.explored[o.g.userData.tile]; continue; }
      if (!o.mark) { world.remove(o.g); objs.delete(id); }
    }
  }

  function syncGhost(S, ui) {
    const kind = ui.placing && ui.mouse.inside && ui.mouseWorld ? ui.placing : null;
    if (kind !== ghostKind) {
      if (ghost) world.remove(ghost);
      ghost = null; ghostKind = kind;
      if (kind) {
        ghost = isMil() ? TB.MIL.building(kind, TB.TEAMS[0].color).g : build(BSPEC[kind] || [], TB.TEAMS[0].color).g;
        ghost.traverse((o) => {
          if (!o.isMesh) return;
          o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.6;
          o.castShadow = false;
        });
        world.add(ghost);
      }
    }
    if (ghost) {
      const d = TB.BUILDINGS[kind];
      const tx = Math.floor(ui.mouseWorld[0] / T - d.w / 2 + 0.5), ty = Math.floor(ui.mouseWorld[1] / T - d.h / 2 + 0.5);
      ghost.position.set((tx + d.w / 2) * T, (ty + d.h / 2) * T, d.naval ? -3 : 0);
    }
  }

  // ---------- Kuygan joylar ----------
  let scorchTex = null, scorchGeo = null;
  const scorches = new Map();
  function syncScorch(S) {
    if (!scorchTex) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      for (let k = 0; k < 14; k++) {
        const x = 64 + (H(k, 1, 401) - 0.5) * 40, y = 64 + (H(k, 2, 402) - 0.5) * 40, r = 20 + H(k, 3, 403) * 30;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(20,16,12,0.35)'); gr.addColorStop(1, 'rgba(20,16,12,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      }
      scorchTex = new THREE.CanvasTexture(c);
      scorchGeo = new THREE.PlaneGeometry(1, 1);
    }
    const live = new Set();
    for (const f of S.effects) {
      if (f.type !== 'scorch') continue;
      live.add(f);
      let m = scorches.get(f);
      if (!m) {
        m = new THREE.Mesh(scorchGeo, new THREE.MeshLambertMaterial({ map: scorchTex, transparent: true, depthWrite: false }));
        m.position.set(f.x, f.y, 1.5);
        m.rotation.z = H(f.x | 0, f.y | 0, 405) * 6.28;
        m.scale.set(f.r * 3, f.r * 3, 1);
        m.receiveShadow = true;
        world.add(m); scorches.set(f, m);
      }
      m.material.opacity = Math.min(1, (1 - f.t / f.dur) * 3);
    }
    for (const [f, m] of scorches) if (!live.has(f)) { world.remove(m); m.material.dispose(); scorches.delete(f); }
  }

  // ---------- Qo'lda chizilgan (eskiz) post-effekti ----------
  // 1) rang + chuqurlik, 2) normallar; so'ng to'liq ekranli shader:
  // chuqurlik/normal uzilishlaridan qora siyoh konturlar, qorong'i joylarda qalam
  // shtrixlari, qog'oz teksturasi va chiziqlarning ozgina "qo'l titrashi".
  let rtColor = null, rtNormal = null, postScene = null, postCam = null, postMat = null, normalMat = null, paperTex = null;
  function makePaper() {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    // silliq shovqin (bir necha oktava)
    const oct = (x, y, f, seed) => {
      const fx = x * f / N, fy = y * f / N, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const h = (a, b) => H(((a % f) + f) % f, ((b % f) + f) % f, seed);
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      return (h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy;
    };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      d[i] = 255 * oct(x, y, 16, 501); d[i + 1] = 255 * oct(x, y, 16, 502);
      const fib = 0.55 * oct(x, y, 64, 503) + 0.3 * oct(x, y, 8, 504) + 0.15 * H(x, y, 505);
      d[i + 2] = 255 * fib; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function ensurePost(vw, vh) {
    if (rtColor && rtColor.width === vw && rtColor.height === vh) return;
    if (rtColor) { rtColor.dispose(); rtNormal.dispose(); }
    rtColor = new THREE.WebGLRenderTarget(vw, vh, { depthTexture: new THREE.DepthTexture(vw, vh), samples: 0 });
    rtNormal = new THREE.WebGLRenderTarget(vw, vh);
    if (!postMat) {
      paperTex = makePaper();
      normalMat = new THREE.MeshNormalMaterial();
      postMat = new THREE.ShaderMaterial({
        uniforms: {
          tColor: { value: null }, tNormal: { value: null }, tDepth: { value: null }, tPaper: { value: paperTex },
          res: { value: new THREE.Vector2() }, R: { value: 1 }, ink: { value: new THREE.Color('#2b2724').convertSRGBToLinear() },
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `
          uniform sampler2D tColor, tNormal, tDepth, tPaper; uniform vec2 res; uniform float R; uniform vec3 ink;
          varying vec2 vUv;
          float dep(vec2 uv) { return texture2D(tDepth, uv).x * R; }
          vec3 nrm(vec2 uv) { return texture2D(tNormal, uv).rgb * 2.0 - 1.0; }
          void main() {
            vec2 px = 1.0 / res;
            vec4 pj = texture2D(tPaper, vUv * res / 256.0 * 0.35);
            vec2 uv = vUv + (pj.rg - 0.5) * px * 2.2;
            float d0 = dep(uv); vec3 n0 = nrm(uv);
            float e = 0.0;
            vec2 dirs[4]; dirs[0] = vec2(1.0, 0.0); dirs[1] = vec2(0.0, 1.0); dirs[2] = vec2(0.7, 0.7); dirs[3] = vec2(0.7, -0.7);
            for (int i = 0; i < 4; i++) {
              vec2 o = dirs[i] * px * 1.5;
              float da = dep(uv + o), db = dep(uv - o);
              e = max(e, smoothstep(3.0, 9.0, abs(da + db - 2.0 * d0)));
              e = max(e, smoothstep(5.0, 14.0, max(abs(da - d0), abs(db - d0))) * 0.8);
              e = max(e, smoothstep(0.18, 0.45, 1.0 - dot(n0, nrm(uv + o))));
            }
            vec3 c = texture2D(tColor, vUv).rgb;
            float bg = step(0.9999, texture2D(tDepth, vUv).x);
            float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
            vec2 fc = gl_FragCoord.xy + (pj.rg - 0.5) * 3.0;
            float h1 = smoothstep(0.42, 0.16, lum) * smoothstep(0.7, 0.95, abs(fract((fc.x + fc.y) / 5.0) - 0.5) * 2.0);
            float h2 = smoothstep(0.15, 0.05, lum) * smoothstep(0.7, 0.95, abs(fract((fc.x - fc.y) / 5.0) - 0.5) * 2.0);
            float paper = texture2D(tPaper, vUv * res / 256.0).b;
            vec3 col = c * (0.9 + 0.16 * paper);
            col = mix(col, ink, clamp(max(h1, h2), 0.0, 1.0) * 0.5);
            col = mix(col, ink, e * (0.75 + 0.25 * pj.b) * (1.0 - bg));
            gl_FragColor = linearToOutputTexel(vec4(col, 1.0));
          }`,
      });
      postScene = new THREE.Scene();
      postCam = new THREE.Camera();
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
      q.frustumCulled = false;
      postScene.add(q);
    }
  }
  function renderSketch(S, vw, vh) {
    ensurePost(vw, vh);
    renderer.setRenderTarget(rtColor);
    renderer.render(scene, camera);
    const bg = scene.background;
    scene.overrideMaterial = normalMat;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rtNormal);
    renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = true;
    scene.overrideMaterial = null; scene.background = bg;
    renderer.setRenderTarget(null);
    const u = postMat.uniforms;
    u.tColor.value = rtColor.texture; u.tNormal.value = rtNormal.texture; u.tDepth.value = rtColor.depthTexture;
    u.res.value.set(vw, vh); u.R.value = (S.W + S.H) * T + 6000;
    renderer.render(postScene, postCam);
  }

  // ---------- Grafika sifati ----------
  // high: ekran zichligida (1.5x gacha), 2048 soya; mid: 80% o'lcham, 1024 soya; low: 60% o'lcham, soyasiz.
  // auto: telefon/kuchsiz qurilmada mid dan boshlanadi va FPS past bo'lsa o'zi pasayadi.
  const QUALITY = { high: { scale: Math.min(1.5, window.devicePixelRatio || 1), shadow: 2048 }, mid: { scale: 0.8, shadow: 1024 }, low: { scale: 0.6, shadow: 0 } };
  let autoLevel = null, curQ = null, fpsAcc = 0, fpsN = 0, lastT = 0;
  function autoStart() {
    const touch = document.body.classList.contains('touch') || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const cores = navigator.hardwareConcurrency || 4;
    return cores <= 2 ? 'low' : (touch || cores <= 4) ? 'mid' : 'high';
  }
  function applyQuality(want, time) {
    let lvl = want;
    if (!QUALITY[want]) {
      if (!autoLevel) autoLevel = autoStart();
      // FPS kuzatuvi: 4 soniya o'rtacha 24 dan past bo'lsa bir pog'ona pasaytiramiz
      if (lastT && time > lastT) { fpsAcc += time - lastT; fpsN++; }
      lastT = time;
      if (fpsAcc > 4) {
        const fps = fpsN / fpsAcc;
        if (fps < 24 && autoLevel !== 'low') autoLevel = autoLevel === 'high' ? 'mid' : 'low';
        fpsAcc = 0; fpsN = 0;
      }
      lvl = autoLevel;
    }
    if (lvl === curQ) return;
    curQ = lvl;
    const q = QUALITY[lvl];
    renderer.setPixelRatio(q.scale);
    sun.castShadow = q.shadow > 0;
    if (q.shadow && sun.shadow.mapSize.x !== q.shadow) {
      sun.shadow.mapSize.set(q.shadow, q.shadow);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    fpsAcc = 0; fpsN = 0;
  }

  // ---------- Chizish ----------
  function render(S, cam, zoom, time, ui, vw, vh, st, bright = 1, quality = 'auto') {
    if (!ready) return false;
    applyQuality(quality, time);
    // Yorqinlik: realistik uslubda ekspozitsiya, boshqalarida CSS filtr
    renderer.toneMappingExposure = 0.78 * bright;
    const f = st === 'realistic' || Math.abs(bright - 1) < 0.01 ? '' : `brightness(${bright})`;
    if (glCanvas.style.filter !== f) glCanvas.style.filter = f;
    style = st === 'sketch' || st === 'realistic' ? st : 'kenney';
    if (style === 'kenney' && !kenneyReady) { ensureKenney(); style = 'realistic'; }
    const sc = QUALITY[curQ].scale;
    if (glCanvas.width !== Math.floor(vw * sc) || glCanvas.height !== Math.floor(vh * sc)) renderer.setSize(vw, vh, false);
    glCanvas.style.display = 'block';
    if (S !== curS || style !== worldStyle) buildWorld(S);
    let ex = 0;
    for (let i = 0; i < S.explored.length; i++) ex += S.explored[i];
    if (ex !== exploredCount) { exploredCount = ex; rebuildNature(S); oreT = 0; }
    oreT -= 1 / 60;
    if (oreT <= 0) { oreT = 0.5; updateOre(S); }
    if (waterMat && waterMat.map) waterMat.map.offset.set((time * 0.02) % 1, (time * 0.013) % 1);
    if (waterMat && waterMat.normalMap) waterMat.normalMap.offset.set((time * 0.012) % 1, (time * 0.007) % 1);
    // Uzoqlashganda normal xarita kichrayib suv oynadek tekis bo'ladi; ortografik kamerada esa butun suv
    // bir xil burchakda quyoshni aks ettirib oqarib ketadi. Shuning uchun aks kuchini zoomga bog'laymiz
    if (waterMat && waterMat.normalMap) waterMat.specularIntensity = Math.min(1, Math.max(0.12, (zoom - 1) / 0.6));
    if (foamMat) foamMat.opacity = 0.55 + 0.25 * Math.sin(time * 1.3);
    syncEntities(S, time);
    syncGhost(S, ui);
    syncScorch(S);
    setCamera(S, cam, zoom, vw, vh);
    if (style === 'sketch') renderSketch(S, Math.floor(vw * sc), Math.floor(vh * sc));
    else renderer.render(scene, camera);
    return true;
  }
  function hide() { if (glCanvas) glCanvas.style.display = 'none'; }

  return {
    init, render, hide,
    invalidate() { curS = null; },
    get ready() { return ready; },
    get failed() { return failed; },
    get loading() { return loading; },
    get quality() { return curQ; },
  };
})();
