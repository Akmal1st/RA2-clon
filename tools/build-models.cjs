// Kenney CC0 GLB modellarini base64 ko'rinishida bitta JS faylga yig'ish.
// Ishlatish: sh tools/fetch-kenney.sh && node tools/build-models.cjs .kenney/3d js/assets3d.js
// Yangi model qo'shish: LIST ga nomini yozing, so'ng js/render3d.js dagi BSPEC/USPEC da ishlating.
const fs = require('fs'), path = require('path');
const ROOT = process.argv[2] || '.kenney/3d', OUT = process.argv[3] || 'js/assets3d.js';
const LIST = {
  space: ['hangar_largeA','hangar_largeB','hangar_roundA','hangar_roundGlass','hangar_smallA','hangar_smallB','machine_generatorLarge','machine_generator','machine_barrelLarge','machine_wireless','chimney_detailed','satelliteDish_large','satelliteDish_detailed','satelliteDish','turret_single','turret_double','structure_closed','structure_detailed','platform_large','supports_low','gate_simple','rocket_baseA','rocket_fuelA','rocket_topA','rocket_sidesA','astronautA','astronautB','rover','weapon_gun','weapon_rifle','craft_racer','craft_speederA','craft_speederB','craft_speederC','craft_speederD','craft_cargoA','craft_cargoB','craft_miner','rock_crystals','rock_crystalsLargeA','crater','barrels'],
  nature: ['tree_pineRoundA','tree_pineRoundC','tree_default','tree_oak','tree_pineTallA','tree_detailed','rock_largeA','rock_largeB','rock_largeC','rock_tallA','rock_tallB','rock_smallA','grass','plant_bush'],
  watercraft: ['boat-speed-a','boat-tug-b'],
};
let out = "'use strict';\n// Avtomatik yaratilgan fayl: Kenney (kenney.nl) 3D modellari, CC0 litsenziyasi.\nTB.MODELS3D = { glb: {}, tex: {}, kit: {} };\n";
let total = 0;
for (const [kit, names] of Object.entries(LIST)) {
  for (const n of names) {
    const b = fs.readFileSync(path.join(ROOT, kit, n + '.glb'));
    total += b.length;
    out += `TB.MODELS3D.glb[${JSON.stringify(n)}]=${JSON.stringify(b.toString('base64'))};TB.MODELS3D.kit[${JSON.stringify(n)}]=${JSON.stringify(kit)};\n`;
  }
  const tex = path.join(ROOT, kit, 'Textures', 'colormap.png');
  if (fs.existsSync(tex)) out += `TB.MODELS3D.tex[${JSON.stringify(kit)}]="data:image/png;base64,${fs.readFileSync(tex).toString('base64')}";\n`;
}
fs.writeFileSync(OUT, out);
console.log('glb bytes', total, 'js bytes', out.length);
