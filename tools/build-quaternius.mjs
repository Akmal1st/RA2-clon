// Quaternius (quaternius.com, CC0) modellarini yuklab olib, siqib, js/assetsq.js ga joylash.
// Manba: github.com/trebeljahr/quaternius-showcase (Quaternius paketlarining GLB nusxalari).
// Ishlatish: npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
//            node tools/build-quaternius.mjs
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, quantize } from '@gltf-transform/functions';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = resolve(ROOT, '.quaternius');
const MODELS = {
  q_tank1: 'tank_pack/Tank.glb', q_tank2: 'tank_pack/Tank2.glb', q_tank3: 'tank_pack/Tank3.glb', q_tank4: 'tank_pack/Tank4.glb',
  q_house1: 'buildings_pack_3/2Story_Balcony_Mat.glb', q_house2: 'buildings_pack_3/1Story_Sign_Mat.glb',
  q_house3: 'buildings_pack_3/2Story_GableRoof_Mat.glb', q_house4: 'buildings_pack_3/3Story_Small_Mat.glb',
};

if (!existsSync(SRC)) execSync(`git clone --depth 1 --filter=blob:none --no-checkout https://github.com/trebeljahr/quaternius-showcase.git "${SRC}"`, { stdio: 'inherit' });
execSync('git sparse-checkout set --no-cone /LICENSES.md /public/glb/tank_pack/ /public/glb/buildings_pack_3/ && git checkout -q HEAD', { cwd: SRC, stdio: 'inherit', shell: true });

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const out = {};
for (const [name, file] of Object.entries(MODELS)) {
  const doc = await io.read(resolve(SRC, 'public/glb', file));
  const root = doc.getRoot();
  // Animatsiya va skelet kerak emas: model dam olish holatida statik ishlatiladi
  root.listAnimations().forEach((a) => a.dispose());
  for (const n of root.listNodes()) if (n.getSkin()) n.setSkin(null);
  root.listSkins().forEach((s) => s.dispose());
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { p.setAttribute('JOINTS_0', null); p.setAttribute('WEIGHTS_0', null); }
  await doc.transform(dedup(), weld(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 8 }));
  const buf = Buffer.from(await io.writeBinary(doc));
  out[name] = buf.toString('base64');
  console.log(name, Math.round(buf.length / 1024) + ' KB');
}
const js = "'use strict';\n// Quaternius (quaternius.com) CC0 modellari, tools/build-quaternius.mjs yaratadi. Qo'lda tahrirlamang.\nTB.QMODELS = " + JSON.stringify(out) + ';\n';
writeFileSync(resolve(ROOT, 'js/assetsq.js'), js);
console.log('js/assetsq.js', Math.round(js.length / 1024) + ' KB');
