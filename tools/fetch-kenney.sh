#!/usr/bin/env sh
# Kenney (kenney.nl, CC0) to'plamlarini GitHub'dagi ko'zgudan faqat kerakli papkalari bilan yuklab olish.
# Natija: .kenney/ (git'ga kiritilmaydi). Keyin: node tools/build-models.cjs ; python3 tools/build-fx.py
set -e
cd "$(dirname "$0")/.."
if [ ! -d .kenney ]; then
  git clone --depth 1 --filter=blob:none --no-checkout https://github.com/shorepine/kenney.git .kenney
fi
cd .kenney
git sparse-checkout init --no-cone
git sparse-checkout set --no-cone /3d/space/ /3d/nature/ /3d/watercraft/ "/2d/Smoke Particles/" /LICENSE.txt
git checkout -q HEAD
echo "Tayyor: .kenney/3d va .kenney/2d"
