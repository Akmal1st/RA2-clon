'use strict';
// Original harbiy 3D modellar (protsedural, three.js primitivlaridan).
// "Eskiz" grafika uslubi uchun: qo'lda chizilgandek ko'rinishni post-effekt beradi.
// O'lchamlar o'yin pikselida, z yuqoriga, birliklar +X tomonga qaraydi.
TB.MIL = (function () {
  const PI = Math.PI;
  const matCache = new Map();
  let gradient = null;

  function toonGradient() {
    if (gradient) return gradient;
    const d = new Uint8Array([70, 140, 215, 255]);
    gradient = new THREE.DataTexture(d, 4, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
    return gradient;
  }
  // Panel choklari, parchinlar va dog'lar: qo'lda chizilgan detal hissi
  let panelTex = null;
  function panels() {
    if (panelTex) return panelTex;
    const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, N, N);
    const H = TB.U.hash;
    for (let k = 0; k < 40; k++) {
      const x = H(k, 1, 901) * N, y = H(k, 2, 902) * N, r = 4 + H(k, 3, 903) * 14;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(90,80,70,${0.05 + H(k, 4, 904) * 0.12})`); gr.addColorStop(1, 'rgba(90,80,70,0)');
      g.fillStyle = gr; g.fillRect(0, 0, N, N);
    }
    g.strokeStyle = 'rgba(70,66,60,0.55)'; g.lineWidth = 1.2;
    for (let i = 0; i <= 4; i++) { const p = i * N / 4; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, N); g.stroke(); }
    for (let i = 0; i <= 2; i++) { const p = i * N / 2; g.beginPath(); g.moveTo(0, p); g.lineTo(N, p); g.stroke(); }
    g.fillStyle = 'rgba(60,56,50,0.6)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) for (const [dx, dy] of [[4, 4], [N / 4 - 4, 4], [4, N / 2 - 4], [N / 4 - 4, N / 2 - 4]]) g.fillRect(i * N / 4 + dx - 1, j * N / 2 + dy - 1, 2, 2);
    for (let k = 0; k < 6; k++) { // zang izlari
      const x = H(k, 5, 905) * N, y = H(k, 6, 906) * N;
      g.fillStyle = 'rgba(120,80,50,0.18)'; g.fillRect(x, y, 2, 6 + H(k, 7, 907) * 14);
    }
    panelTex = new THREE.CanvasTexture(c);
    panelTex.encoding = THREE.sRGBEncoding;
    panelTex.wrapS = panelTex.wrapT = THREE.RepeatWrapping;
    return panelTex;
  }
  const PANELED = new Set();
  // Material rejimi: 'toon' (eskiz uslubi) yoki 'pbr' (realistik: metall bo'yoq, akslar)
  let mode = 'toon';
  function setMode(m) { mode = m === 'pbr' ? 'pbr' : 'toon'; }
  function pbrParams(hex, team) {
    if (team) return { metalness: 0.4, roughness: 0.28 };
    if (hex === C.glass) return { metalness: 0.2, roughness: 0.06 };
    if (hex === C.steel || hex === C.dark || hex === C.black) return { metalness: 0.65, roughness: 0.42 };
    if (hex === C.track) return { metalness: 0.4, roughness: 0.7 };
    if (hex === C.gold) return { metalness: 0.8, roughness: 0.25 };
    if (hex === C.wall || hex === C.wall2) return { metalness: 0.3, roughness: 0.5 };
    return { metalness: 0.05, roughness: 0.8 };
  }
  function M(hex, opts, team) {
    const key = mode + hex + (team ? 'T' : '') + (opts ? JSON.stringify(opts) : '');
    let m = matCache.get(key);
    if (!m) {
      const base = mode === 'pbr' ? (PBR_COLOR[hex] || (team ? shade(hex, 0.85) : hex)) : hex;
      const o = Object.assign({ color: new THREE.Color(base).convertSRGBToLinear() }, opts || {});
      if (PANELED.has(hex)) o.map = panels();
      if (mode === 'pbr' && team) m = new THREE.MeshPhysicalMaterial(Object.assign(o, { metalness: 0.25, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.12 }));
      else if (mode === 'pbr') m = new THREE.MeshStandardMaterial(Object.assign(o, pbrParams(hex, team)));
      else m = new THREE.MeshToonMaterial(Object.assign(o, { gradientMap: toonGradient() }));
      matCache.set(key, m);
    }
    return m;
  }
  const C = {
    wall: '#dcd6ca', wall2: '#c4beb2', steel: '#a8acaf', dark: '#55585b', black: '#2e3032',
    glass: '#86b9d3', hazard: '#e2b43a', rust: '#9a6a44', track: '#3d3f41', skin: '#e7b996',
    olive: '#8d8a6a', roof: '#8b5a3c', water: '#5e8fa8', gold: '#f2c43a', light: '#fff3c0',
  };
  for (const k of ['wall', 'wall2', 'steel']) PANELED.add(C[k]);
  // Realistik rejimda devorlar to'qroq metall-kulrang (rasmdagidek)
  const PBR_COLOR = { [C.wall]: '#aeb2b6', [C.wall2]: '#8e9398', [C.steel]: '#8f9499' };
  function shade(hex, f) {
    const c = new THREE.Color(hex);
    return '#' + c.multiplyScalar(f).getHexString();
  }

  // ---------- Geometriya yordamchilari ----------
  function add(g, mesh, x = 0, y = 0, z = 0) {
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  }
  const geoCache = new Map();
  function G(key, make) { let g = geoCache.get(key); if (!g) { g = make(); geoCache.set(key, g); } return g; }
  function box(g, w, d, h, mat, x = 0, y = 0, z = 0) {
    const geo = G(`b${w},${d},${h}`, () => { const b = new THREE.BoxGeometry(w, d, h); b.translate(0, 0, h / 2); return b; });
    return add(g, new THREE.Mesh(geo, mat), x, y, z);
  }
  // Z o'qi bo'ylab silindr (pastki asosi z da)
  function cyl(g, rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 16) {
    const geo = G(`c${rt},${rb},${h},${seg}`, () => { const c = new THREE.CylinderGeometry(rt, rb, h, seg); c.rotateX(PI / 2); c.translate(0, 0, h / 2); return c; });
    return add(g, new THREE.Mesh(geo, mat), x, y, z);
  }
  // X o'qi bo'ylab silindr (markazi x0 dan uzunligi len)
  function barrel(g, r, len, mat, x0 = 0, y = 0, z = 0, seg = 10) {
    const geo = G(`x${r},${len},${seg}`, () => { const c = new THREE.CylinderGeometry(r, r, len, seg); c.rotateZ(-PI / 2); c.translate(len / 2, 0, 0); return c; });
    return add(g, new THREE.Mesh(geo, mat), x0, y, z);
  }
  // Y o'qi bo'ylab silindr (g'ildirak)
  function wheel(g, r, w, mat, x, y, z) {
    const geo = G(`w${r},${w}`, () => new THREE.CylinderGeometry(r, r, w, 12));
    return add(g, new THREE.Mesh(geo, mat), x, y, z);
  }
  function sphere(g, r, mat, x = 0, y = 0, z = 0, half = false) {
    const geo = G(`s${r},${half}`, () => { const s = new THREE.SphereGeometry(r, 16, half ? 8 : 12, 0, PI * 2, 0, half ? PI / 2 : PI); s.rotateX(PI / 2); return s; });
    return add(g, new THREE.Mesh(geo, mat), x, y, z);
  }
  function cone(g, r, h, mat, x = 0, y = 0, z = 0, seg = 12) { return cyl(g, 0.01, r, h, mat, x, y, z, seg); }
  // Sovutish minorasi (giperboloid)
  function tower(g, rb, rw, rt, h, mat, x, y, z = 0) {
    const geo = G(`t${rb},${rw},${rt},${h}`, () => {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, r = rw + (rb - rw) * Math.pow(1 - t, 2.2) * (t < 0.6 ? 1 : 1) + (rt - rw) * Math.pow(t, 3);
        pts.push(new THREE.Vector2(r, t * h));
      }
      const l = new THREE.LatheGeometry(pts, 20); l.rotateX(PI / 2); return l;
    });
    const m = add(g, new THREE.Mesh(geo, mat), x, y, z);
    m.material = mat.clone(); m.material.side = THREE.DoubleSide;
    return m;
  }
  // Yarim silindr tom (X bo'ylab)
  function arch(g, len, r, mat, x = 0, y = 0, z = 0) {
    const geo = G(`a${len},${r}`, () => { const c = new THREE.CylinderGeometry(r, r, len, 16, 1, false, -PI / 2, PI); c.rotateZ(-PI / 2); return c; });
    return add(g, new THREE.Mesh(geo, mat), x, y, z);
  }
  // Antenna likopchasi
  function dish(g, r, mat, x, y, z, tilt = 0.7, yaw = 0) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    pivot.rotation.z = yaw;
    const inner = new THREE.Group(); inner.rotation.y = -tilt; pivot.add(inner);
    const geo = G(`d${r}`, () => { const s = new THREE.SphereGeometry(r, 18, 6, 0, PI * 2, 0, 0.75); s.rotateX(PI); s.translate(0, r, 0); s.rotateX(PI / 2); return s; });
    const m = mat.clone(); m.side = THREE.DoubleSide;
    const dm = new THREE.Mesh(geo, m); dm.castShadow = true; inner.add(dm);
    const st = new THREE.Mesh(G('dst', () => { const c = new THREE.CylinderGeometry(0.6, 0.6, 1, 6); c.rotateX(PI / 2); c.translate(0, 0, 0.5); return c; }), M(C.dark));
    st.scale.set(1, 1, r * 0.9); inner.add(st);
    g.add(pivot);
    return pivot;
  }
  function stripe(g, w, d, mat, x, y, z) { return box(g, w, d, 1.2, mat, x, y, z); }
  function windows(g, n, len, h, side, x, y, z, along = 'x') {
    const mat = M(C.glass);
    for (let i = 0; i < n; i++) {
      const o = -len / 2 + (i + 0.5) * (len / n);
      if (along === 'x') box(g, len / n * 0.55, 0.8, h, mat, x + o, y + side, z);
      else box(g, 0.8, len / n * 0.55, h, mat, x + side, y + o, z);
    }
  }
  function slab(g, w, d, h = 3) { box(g, w, d, h, M(C.wall2)); box(g, w - 2, d - 2, 0.6, M(shade(C.wall2, 0.9)), 0, 0, h); }
  function hazardStripes(g, w, x, y, z) {
    for (let i = 0; i < 5; i++) box(g, w / 10, 2.2, 0.5, M(i % 2 ? C.black : C.hazard), x - w / 2 + (i + 0.5) * (w / 5), y, z);
  }
  function emblem(g, team, x, y, z, s = 5, faceY = true) {
    // Jamoa gerbi: romb ichida doira (o'zimizning belgimiz)
    const grp = new THREE.Group();
    const d = new THREE.Mesh(G('emb', () => { const b = new THREE.BoxGeometry(1, 0.5, 1); b.rotateY(PI / 4); return b; }), team);
    d.scale.set(s, 1, s); grp.add(d);
    const c = new THREE.Mesh(G('embc', () => { const c = new THREE.CylinderGeometry(0.35, 0.35, 0.7, 12); return c; }), M('#f4f0e6'));
    c.scale.set(s, 1, s); c.position.y = faceY ? 0.15 : 0; grp.add(c);
    grp.position.set(x, y, z);
    if (!faceY) grp.rotation.z = PI / 2;
    g.add(grp);
    return grp;
  }

  // ---------- Binolar ----------
  function building(kind, hex) {
    const g = new THREE.Group();
    const team = M(hex, null, true), teamD = M(shade(hex, 0.7), null, true);
    const W = M(C.wall), W2 = M(C.wall2), S = M(C.steel), D = M(C.dark);
    let tnode = null;
    switch (kind) {
      case 'hq': {
        slab(g, 94, 94, 3);
        box(g, 62, 54, 24, W, -6, -4, 3);
        box(g, 62, 3, 4, team, -6, -31, 20); box(g, 3, 54, 4, team, -37, -4, 20);
        box(g, 34, 30, 14, W2, -10, -8, 27); box(g, 36, 32, 2, teamD, -10, -8, 41);
        box(g, 22, 4, 12, D, -6, 23, 3); // darvoza
        box(g, 24, 14, 2, M(C.hazard), -6, 32, 3);
        box(g, 24, 10, 1, W2, -6, 40, 3);
        cyl(g, 6, 6, 30, W, 28, -28, 3); cyl(g, 7, 7, 3, team, 28, -28, 33); cyl(g, 1, 1, 14, D, 28, -28, 36);
        cyl(g, 5, 6, 18, W2, 30, 22, 3); cyl(g, 5.5, 5.5, 2, team, 30, 22, 21);
        dish(g, 10, W, -10, -8, 43, 0.9, 0.6);
        emblem(g, team, -6, 23.5, 18, 7);
        windows(g, 4, 50, 3, -27.5, -6, -4, 12);
        break;
      }
      case 'power': {
        slab(g, 62, 62, 3);
        for (const [x, y] of [[-12, -12], [14, 8]]) {
          tower(g, 15, 10.5, 12, 40, W, x, y, 3);
          cyl(g, 12.2, 12.2, 4, team, x, y, 37); cyl(g, 13.4, 13.6, 3, team, x, y, 9);
        }
        box(g, 22, 18, 12, W2, 14, -16, 3); box(g, 22, 18, 1.5, D, 14, -16, 15);
        barrel(g, 2, 18, S, -4, -2, 6); box(g, 4, 4, 10, D, 22, -16, 15);
        emblem(g, team, 14, -6.5, 9, 4);
        break;
      }
      case 'refinery': {
        slab(g, 94, 94, 3);
        box(g, 54, 40, 22, W, -12, -18, 3); box(g, 56, 42, 2, teamD, -12, -18, 25);
        windows(g, 5, 46, 3, 20.5, -12, -18, 12);
        cyl(g, 10, 10, 30, S, 28, -24, 3); sphere(g, 10, S, 28, -24, 33, true); cyl(g, 10.3, 10.3, 3, team, 28, -24, 18);
        cyl(g, 8, 8, 24, S, 28, 2, 3); sphere(g, 8, S, 28, 2, 27, true);
        cyl(g, 3, 3.5, 40, W2, -30, -30, 25); cyl(g, 3.6, 3.6, 3, team, -30, -30, 58);
        barrel(g, 1.8, 26, D, 2, -24, 14);
        box(g, 60, 30, 1, M(shade(C.wall2, 0.85)), -6, 28, 3); hazardStripes(g, 50, -6, 14, 3.6); hazardStripes(g, 50, -6, 42, 3.6);
        emblem(g, team, -12, 2.5, 14, 6);
        break;
      }
      case 'barracks': {
        slab(g, 62, 62, 3);
        box(g, 52, 40, 10, W, 0, 0, 3);
        arch(g, 52, 20, W2, 0, 0, 13);
        for (const x of [-18, 0, 18]) box(g, 3, 41, 1, team, x, 0, 13).scale.set(1, 1, 1);
        arch(g, 3.2, 20.6, team, -18, 0, 13); arch(g, 3.2, 20.6, team, 18, 0, 13);
        box(g, 14, 2, 9, D, 0, 20.5, 3); box(g, 16, 10, 1.5, W2, 0, 26, 3);
        emblem(g, team, -18, 20.6, 8, 4);
        for (let i = 0; i < 4; i++) box(g, 5, 3, 3, M(C.olive), 22 - i * 5.5, 27, 3);
        break;
      }
      case 'factory': {
        slab(g, 94, 94, 3);
        box(g, 80, 56, 16, W, -2, -8, 3);
        arch(g, 80, 28, W2, -2, -8, 19);
        for (const x of [-30, -10, 10, 30]) arch(g, 4, 28.6, team, x - 2, -8, 19);
        box(g, 30, 2, 15, D, -2, 20.5, 3); box(g, 30, 1.5, 2, M(C.hazard), -2, 21.5, 16);
        box(g, 34, 22, 1, M(shade(C.wall2, 0.85)), -2, 32, 3); hazardStripes(g, 30, -2, 42, 3.6);
        cyl(g, 4, 5, 46, W2, 34, -34, 3); cyl(g, 4.4, 4.4, 3, team, 34, -34, 46);
        box(g, 4, 4, 30, S, -40, 26, 3); box(g, 4, 4, 30, S, 36, 26, 3); box(g, 80, 4, 4, S, -2, 26, 33);
        emblem(g, team, 26, 20.5, 10, 5);
        break;
      }
      case 'radar': {
        slab(g, 62, 62, 3);
        cyl(g, 20, 23, 10, W, 0, 0, 3); cyl(g, 20.5, 20.5, 2.5, team, 0, 0, 9);
        cyl(g, 6, 8, 12, W2, 0, 0, 13);
        tnode = dish(g, 20, W, 0, 0, 26, 0.75, 0.8);
        box(g, 12, 10, 8, W2, 18, 18, 3); emblem(g, team, 18, 23.2, 5, 3);
        break;
      }
      case 'turret': {
        cyl(g, 13, 15, 9, W2, 0, 0, 0); cyl(g, 13.4, 13.4, 2, team, 0, 0, 6);
        tnode = new THREE.Group(); tnode.position.z = 9; g.add(tnode);
        box(tnode, 12, 11, 7, W); box(tnode, 12.5, 11.5, 1.5, team, 0, 0, 7);
        barrel(tnode, 1.2, 14, D, 5, -2.5, 3.5); barrel(tnode, 1.2, 14, D, 5, 2.5, 3.5);
        break;
      }
      case 'cannon': {
        for (const [x, y] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) { const l = box(g, 4, 4, 20, W2, x, y, 0); l.rotation.set(-y * 0.012, x * 0.012, 0); }
        box(g, 24, 24, 4, W, 0, 0, 18); box(g, 25, 25, 1.5, team, 0, 0, 22);
        tnode = new THREE.Group(); tnode.position.z = 23; g.add(tnode);
        cyl(tnode, 8, 9, 8, W, 0, 0, 0); cyl(tnode, 8.3, 8.3, 2, team, 0, 0, 5);
        barrel(tnode, 1.8, 20, D, 4, -3, 5); barrel(tnode, 1.8, 20, D, 4, 3, 5);
        box(tnode, 4, 12, 4, S, 4, 0, 3);
        break;
      }
      case 'tech': {
        slab(g, 62, 62, 3);
        cyl(g, 24, 25, 14, W, 0, 0, 3); cyl(g, 24.4, 24.4, 2.5, team, 0, 0, 14);
        sphere(g, 22, W2, 0, 0, 17, true);
        sphere(g, 9, M(C.glass), 0, 0, 36, true);
        cyl(g, 1, 1, 18, D, 14, -14, 17); sphere(g, 2, team, 14, -14, 35);
        box(g, 12, 6, 10, D, 0, 24, 3); emblem(g, team, 0, 27.2, 6, 3.5);
        break;
      }
      case 'airfield': {
        slab(g, 62, 62, 2);
        box(g, 40, 40, 0.6, M(C.dark), -6, -4, 2); hazardStripes(g, 36, -6, -24, 2.4);
        const ring = cyl(g, 12, 12, 0.5, M(C.hazard), -6, -4, 2.6); ring.scale.set(1, 1, 1);
        cyl(g, 10, 10, 0.7, M(C.dark), -6, -4, 2.7);
        cyl(g, 6, 7, 26, W, 22, 20, 2); cyl(g, 8, 7, 7, M(C.glass), 22, 20, 28); cyl(g, 8.5, 8.5, 2, team, 22, 20, 35);
        box(g, 14, 10, 10, W2, 22, -18, 2); box(g, 14.5, 10.5, 1.5, team, 22, -18, 12);
        break;
      }
      case 'shipyard': {
        box(g, 94, 94, 5, M(C.wall2), 0, 0, -2); box(g, 54, 70, 2, M(C.water), -10, 6, 2.2);
        for (const x of [-40, 20]) box(g, 4, 4, 34, S, x, -30, 3);
        box(g, 66, 5, 5, S, -10, -30, 37); box(g, 8, 8, 8, M(C.hazard), 4, -30, 30);
        box(g, 24, 18, 18, W, 30, 28, 3); box(g, 25, 19, 2, team, 30, 28, 21);
        for (let i = 0; i < 4; i++) cyl(g, 1.6, 1.6, 4, D, 18, -18 + i * 14, 3);
        emblem(g, team, 30, 18.5, 12, 4);
        break;
      }
      case 'orbital': {
        slab(g, 62, 62, 3);
        cyl(g, 22, 24, 8, W, 0, 0, 3); cyl(g, 22.4, 22.4, 2, team, 0, 0, 9);
        cyl(g, 7, 9, 14, W2, 0, 0, 11);
        dish(g, 22, W, 0, 0, 26, 0.15, 0);
        cyl(g, 1.2, 2, 22, S, 0, 0, 26); sphere(g, 3, M(C.glass), 0, 0, 49);
        for (const a of [0, 2.1, 4.2]) cyl(g, 1, 1, 20, D, Math.cos(a) * 20, Math.sin(a) * 20, 11);
        break;
      }
      case 'missile': {
        slab(g, 62, 62, 3);
        box(g, 40, 40, 6, W2, 0, 0, 3); box(g, 30, 30, 1, D, 0, 0, 9);
        hazardStripes(g, 36, 0, -18, 9.2); hazardStripes(g, 36, 0, 18, 9.2);
        for (const [x, y] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) { box(g, 5, 5, 34, W, x, y, 9); box(g, 5.4, 5.4, 3, team, x, y, 34); }
        cyl(g, 5, 5, 34, M('#ecebe6'), 0, 0, 9); cyl(g, 5.2, 5.2, 4, team, 0, 0, 30); cone(g, 5, 12, team, 0, 0, 43);
        for (const a of [0, PI / 2, PI, PI * 1.5]) { const f = box(g, 7, 1, 8, teamD, Math.cos(a) * 6, Math.sin(a) * 6, 9); f.rotation.z = a; }
        break;
      }
      case 'house': {
        slab(g, 60, 60, 2);
        box(g, 44, 34, 30, M('#d8c9a8'), -2, -4, 2);
        const roof = new THREE.Mesh(G('roof', () => { const s = new THREE.CylinderGeometry(1, 1, 1, 3); s.rotateZ(PI / 2); return s; }), M(C.roof));
        roof.scale.set(46, 21, 9); roof.position.set(-2, -4, 36); roof.rotation.x = 0; roof.castShadow = true; g.add(roof);
        windows(g, 4, 38, 5, 17.5, -2, -4, 8); windows(g, 4, 38, 5, 17.5, -2, -4, 20);
        windows(g, 3, 28, 5, 22.5, -2, -4, 8, 'y'); windows(g, 3, 28, 5, 22.5, -2, -4, 20, 'y');
        box(g, 8, 2, 10, M(C.rust), -2, 13.5, 2);
        break;
      }
      default: box(g, 30, 30, 20, W);
    }
    return { g, tnode };
  }

  // ---------- Birliklar ----------
  function soldier(hex, kind) {
    const g = new THREE.Group();
    const team = M(hex), uni = M(shade(hex, 0.75)), D = M(C.dark);
    const helm = kind === 'engineer' ? M(C.hazard) : team;
    const limbs = [];
    const mkLimb = (y, z, len, w, mat, s) => {
      const p = new THREE.Group(); p.position.set(0, y, z); g.add(p);
      const m = box(p, w, w, len, mat, 0, 0, -len); m.castShadow = true;
      limbs.push({ n: p, s }); return p;
    };
    mkLimb(-1.4, 6, 6, 2.1, uni, 1); mkLimb(1.4, 6, 6, 2.1, uni, -1);
    box(g, 3.6, 5, 6, team, 0, 0, 6);
    sphere(g, 1.7, M(C.skin), 0.2, 0, 13.3);
    sphere(g, 2.1, helm, 0, 0, 13.6, true);
    mkLimb(-3, 11.5, 5, 1.6, team, -1); mkLimb(3, 11.5, 5, 1.6, team, 1);
    if (kind === 'rocket') { barrel(g, 1.3, 11, M(C.olive), -4, 2.6, 12.5); }
    else if (kind === 'sniper') { barrel(g, 0.5, 13, D, -2, -2.5, 9.5); }
    else if (kind === 'grenad') { box(g, 2.5, 4, 3, M(C.olive), -2.4, 0, 6); barrel(g, 0.6, 6, D, 0, -2.5, 9.5); }
    else if (kind === 'engineer') { box(g, 3, 4, 4, M(C.olive), -2.6, 0, 6.5); }
    else barrel(g, 0.6, 8, D, -1, -2.5, 9.5);
    return { g, limbs };
  }

  function tracks(g, len, y, h = 6, w = 5) {
    const T = M(C.track);
    box(g, len, w, h, T, 0, y, 0.5);
    for (let i = 0; i < 5; i++) wheel(g, 2.4, w + 0.6, M(C.dark), -len / 2 + 3 + i * ((len - 6) / 4), y, 3);
  }
  function wheels(g, xs, yW, r = 3.2) {
    for (const x of xs) for (const y of [-yW, yW]) wheel(g, r, 2.6, M(C.black), x, y, r);
  }
  function vehicle(kind, hex) {
    const g = new THREE.Group();
    const team = M(hex, null, true), teamD = M(shade(hex, 0.72), null, true), S = M(C.steel), W = M(C.wall), D = M(C.dark);
    let turret = null, rotor = null;
    const mkTurret = (z) => { turret = new THREE.Group(); turret.position.z = z; g.add(turret); return turret; };
    switch (kind) {
      case 'ltank': {
        tracks(g, 22, -6.5); tracks(g, 22, 6.5);
        box(g, 22, 10, 5, S, 0, 0, 2); box(g, 6, 10, 1, team, 7, 0, 7);
        const t = mkTurret(7); box(t, 10, 8, 4.5, W); box(t, 10.4, 8.4, 1.2, team, 0, 0, 3.3); barrel(t, 0.9, 13, D, 4, 0, 2.4);
        break;
      }
      case 'htank': {
        tracks(g, 28, -8, 7, 6); tracks(g, 28, 8, 7, 6);
        box(g, 28, 12, 6, S, 0, 0, 2.5); box(g, 8, 12, 1, team, 9, 0, 8.5);
        const t = mkTurret(8.5); box(t, 14, 11, 5.5, W); box(t, 14.4, 11.4, 1.4, team, 0, 0, 4);
        barrel(t, 1.1, 17, D, 5, -2.2, 2.8); barrel(t, 1.1, 17, D, 5, 2.2, 2.8); cyl(t, 1.6, 1.6, 2, S, -3, 2, 5.5);
        break;
      }
      case 'laser': {
        tracks(g, 26, -7.5); tracks(g, 26, 7.5);
        box(g, 26, 11, 5, W, 0, 0, 2); box(g, 26.2, 2, 5.2, team, 0, 0, 2);
        const t = mkTurret(7); cyl(t, 6, 7, 4, S); sphere(t, 4, M(C.glass), 0, 0, 4, true);
        barrel(t, 1.4, 14, M(C.glass), 3, 0, 3); barrel(t, 2, 3, team, 15, 0, 3);
        break;
      }
      case 'flame': {
        tracks(g, 24, -7); tracks(g, 24, 7);
        box(g, 24, 11, 5, S, 0, 0, 2);
        for (const y of [-3, 3]) { barrel(g, 2.4, 10, M(C.rust), -11, y, 9.5); }
        box(g, 7, 11, 1, team, 6, 0, 7);
        const t = mkTurret(7); box(t, 8, 7, 4, W); box(t, 8.4, 7.4, 1, team, 0, 0, 3); barrel(t, 1.3, 10, D, 3, 0, 2); barrel(t, 1.8, 2, M(C.black), 12, 0, 2);
        break;
      }
      case 'arty': {
        wheels(g, [-8, -2, 8], 6.5);
        box(g, 24, 11, 4, S, 0, 0, 3.5); box(g, 7, 10, 6, W, 8, 0, 7.5); box(g, 1, 9, 3, M(C.glass), 11.6, 0, 9.5); box(g, 7.4, 10.4, 1, team, 8, 0, 13.5);
        const t = mkTurret(7.5); t.position.x = -4; box(t, 9, 8, 4, team); barrel(t, 1.2, 20, D, 2, 0, 3); t.children[1].rotation.y = -0.25;
        break;
      }
      case 'scout': {
        wheels(g, [-6, 6], 6, 3);
        box(g, 18, 10, 4, S, 0, 0, 3); box(g, 8, 9, 4, team, -2, 0, 7); box(g, 1, 8, 3, M(C.glass), 3, 0, 7.5);
        const t = mkTurret(11); t.position.x = -3; cyl(t, 1.5, 1.5, 2, D); barrel(t, 0.6, 8, D, 0, 0, 1.6);
        break;
      }
      case 'harvester': {
        wheels(g, [-9, 0, 9], 8, 3.6);
        box(g, 30, 15, 5, D, 0, 0, 3.5); box(g, 9, 14, 9, W, 10, 0, 8.5); box(g, 1, 12, 4, M(C.glass), 14.6, 0, 12); box(g, 9.4, 14.4, 1.4, team, 10, 0, 17.5);
        box(g, 18, 15, 10, M(C.hazard), -5, 0, 8.5); box(g, 18.4, 3, 10.4, M(C.black), -5, 0, 8.3);
        box(g, 4, 16, 4, S, 17, 0, 3);
        break;
      }
      case 'mcv': {
        wheels(g, [-12, -4, 4, 12], 9, 3.6);
        box(g, 34, 17, 5, D, 0, 0, 3.5); box(g, 8, 15, 10, W, 13, 0, 8.5); box(g, 1, 13, 4, M(C.glass), 16.6, 0, 13);
        box(g, 24, 16, 12, W, -5, 0, 8.5); box(g, 24.4, 16.4, 2, team, -5, 0, 20.5); cyl(g, 3, 3, 4, S, -10, 0, 20.5); dish(g, 4, S, 0, 3, 22, 0.8, 0.4);
        break;
      }
      case 'heli': {
        const body = new THREE.Group(); body.position.z = 0; g.add(body);
        sphere(body, 6, team, 2, 0, 6).scale.set(1.5, 0.9, 0.85);
        sphere(body, 4, M(C.glass), 7, 0, 7.5).scale.set(1.1, 0.8, 0.7);
        box(body, 20, 2.4, 2.4, teamD, -13, 0, 6); box(body, 2, 1, 6, team, -22, 0, 6);
        box(body, 14, 1, 1, D, 1, -5, 0.5); box(body, 14, 1, 1, D, 1, 5, 0.5);
        for (const y of [-5, 5]) box(body, 1, 1, 3, D, 1, y, 0.5);
        box(body, 6, 7, 1.5, S, 0, -6.5, 4); box(body, 6, 7, 1.5, S, 0, 6.5, 4);
        cyl(body, 1, 1, 3, D, 2, 0, 10.5);
        rotor = new THREE.Group(); rotor.position.set(2, 0, 13.5); body.add(rotor);
        box(rotor, 44, 2, 0.6, M(C.black)); box(rotor, 2, 44, 0.6, M(C.black));
        break;
      }
      case 'gunboat': {
        hull(g, 30, 10, 5, S); box(g, 10, 7, 5, W, -4, 0, 5); box(g, 10.4, 7.4, 1, team, -4, 0, 10); box(g, 1, 6, 2, M(C.glass), 1.5, 0, 7.5);
        const t = mkTurret(5); t.position.x = 8; cyl(t, 2.6, 3, 2.5, D); barrel(t, 0.8, 8, D, 1, 0, 1.6);
        break;
      }
      case 'destroyer': {
        hull(g, 44, 13, 6, S); box(g, 14, 9, 8, W, -4, 0, 6); box(g, 8, 7, 6, W, -6, 0, 14); box(g, 14.4, 9.4, 1.2, team, -4, 0, 14);
        box(g, 1, 7, 2, M(C.glass), -1.8, 0, 17); cyl(g, 0.6, 0.6, 14, D, -6, 0, 20); cyl(g, 2, 2.4, 5, D, -14, 0, 6);
        const t = mkTurret(6); t.position.x = 12; cyl(t, 3.6, 4, 3, W); box(t, 4, 6, 2, team, 0, 0, 3); barrel(t, 1, 12, D, 2, -1.2, 2); barrel(t, 1, 12, D, 2, 1.2, 2);
        const t2 = new THREE.Group(); t2.position.set(-17, 0, 6); g.add(t2); cyl(t2, 3, 3.4, 2.6, W); barrel(t2, 0.9, 9, D, 1, 0, 1.6); t2.rotation.z = PI;
        break;
      }
      default: box(g, 20, 12, 8, team);
    }
    return { g, turret, rotor };
  }
  function hull(g, len, w, h, mat) {
    const key = `h${len},${w},${h}`;
    const geo = G(key, () => {
      const s = new THREE.Shape();
      s.moveTo(-len / 2, -w / 2); s.lineTo(len * 0.22, -w / 2); s.quadraticCurveTo(len * 0.42, -w / 2, len / 2, 0);
      s.quadraticCurveTo(len * 0.42, w / 2, len * 0.22, w / 2); s.lineTo(-len / 2, w / 2); s.lineTo(-len / 2, -w / 2);
      return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
    });
    add(g, new THREE.Mesh(geo, mat), 0, 0, -1);
    add(g, new THREE.Mesh(geo, M(shade(C.steel, 0.6))), 0, 0, -1.6).scale.set(1.01, 1.04, 0.15);
  }

  function unit(kind, hex) {
    const d = TB.UNITS[kind];
    if (d && d.infantry) { const s = soldier(hex, kind); s.g.scale.setScalar(1.25); return { g: s.g, limbs: s.limbs }; }
    const v = vehicle(kind, hex);
    v.g.scale.setScalar(kind === 'destroyer' || kind === 'mcv' ? 1.15 : 1.3);
    return v;
  }

  // ---------- Tabiat (birlik o'lchamida: kengligi ~1) ----------
  function nature() {
    const out = {};
    const leaf = [M('#5f8f3c'), M('#4c7a32'), M('#76a046')], trunk = M('#7a5638'), rock = M('#a8a298'), rock2 = M('#8e887d');
    const mk = (f) => { const g = new THREE.Group(); f(g); return g; };
    out.pine = mk((g) => { cyl(g, 0.06, 0.08, 0.3, trunk); cone(g, 0.5, 0.7, leaf[1], 0, 0, 0.25, 8); cone(g, 0.38, 0.55, leaf[1], 0, 0, 0.6, 8); cone(g, 0.25, 0.4, leaf[0], 0, 0, 0.92, 8); });
    out.oak = mk((g) => { cyl(g, 0.07, 0.1, 0.45, trunk); const a = sphere(g, 0.42, leaf[2], 0, 0, 0.75); a.scale.set(1, 1, 0.85); const b = sphere(g, 0.3, leaf[0], 0.2, 0.15, 0.95); b.scale.set(1, 1, 0.9); });
    out.bush = mk((g) => { const a = sphere(g, 0.5, leaf[0], 0, 0, 0.2); a.scale.set(1, 1, 0.6); });
    out.rockA = mk((g) => { const m = new THREE.Mesh(G('ico', () => new THREE.DodecahedronGeometry(0.5, 0)), rock); m.scale.set(1, 0.8, 0.7); add(g, m, 0, 0, 0.2); });
    out.rockB = mk((g) => { const m = new THREE.Mesh(G('ico2', () => new THREE.IcosahedronGeometry(0.45, 0)), rock2); m.scale.set(0.9, 1, 1.3); add(g, m, 0, 0, 0.35); });
    out.ore = mk((g) => {
      const gold = M(C.gold, { emissive: new THREE.Color('#5a3a00') });
      for (const [x, y, s, h] of [[0, 0, 0.22, 0.55], [0.25, 0.12, 0.15, 0.35], [-0.2, 0.18, 0.14, 0.3], [0.05, -0.25, 0.16, 0.4]]) {
        const m = new THREE.Mesh(G('oct', () => new THREE.OctahedronGeometry(1, 0)), gold);
        m.scale.set(s * 1.3, s * 1.3, h * 0.6); add(g, m, x, y, h * 0.35);
      }
      const b = new THREE.Mesh(G('ico3', () => new THREE.DodecahedronGeometry(0.3, 0)), M('#8a6a2e')); b.scale.set(1.2, 1, 0.4); add(g, b, 0, 0, 0.05);
    });
    out.crater = mk((g) => {
      const c = cyl(g, 0.5, 0.45, 0.06, M('#5a4a34'), 0, 0, 0, 14);
      const gold = M(C.gold, { emissive: new THREE.Color('#6a4400') });
      for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(G('oct', () => new THREE.OctahedronGeometry(1, 0)), gold); const a = i * 1.3; m.scale.set(0.09, 0.09, 0.25); add(g, m, Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.15); }
      return c;
    });
    return out;
  }

  return { building, unit, nature, M, C, setMode, get mode() { return mode; } };
})();
