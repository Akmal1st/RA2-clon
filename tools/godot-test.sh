#!/bin/sh
# Godot sinovlari: mustaqil qismlar parallel (bir vaqtda yadrolarning yarmi, kamida 3 ta; JOBS=n bilan o'zgaradi). Loglar: godot/tests/output/*.log
cd "$(dirname "$0")/.." || exit 1
mkdir -p godot/tests/output
godot --headless --path godot --import 2>&1 | grep ERROR
# sinov faylida xato bo'lsa, qismlar vaqt chegarasigacha kutib qolmasin
if timeout 12 godot --headless --path godot res://tests/tests.tscn -- tekshir 2>&1 | grep -A1 "Parse Error\|Compile Error"; then echo "XATO: sinov kodi yuklanmadi"; exit 1; fi
[ $# -eq 0 ] && set -- campaign base saves maps bigmaps huge multi crew build aiuse rescue control terrain points wood upgrades duels=0 duels=1 duels=2 ai=arctic ai=sky ai=port ai=oasis ai=fort ai=caravan ai=aurora ai=geyser ai=quake ai=scorpion
n=$(($(nproc 2>/dev/null || echo 4) / 2)); [ $n -lt 3 ] && n=3
printf '%s\n' "$@" | xargs -P "${JOBS:-$n}" -I{} sh -c 'timeout 300 godot --headless --path godot res://tests/tests.tscn -- "{}" > "godot/tests/output/{}.log" 2>&1 && ! grep -qE "SCRIPT ERROR|^ERROR: (Can|Index|Condition)" "godot/tests/output/{}.log" && echo "{}: OTDI" || { echo "{}: XATO"; exit 1; }'
r=$?
for p in "$@"; do grep -hE "XATO|SCRIPT ERROR|^ERROR: (Can't|Index|Condition)|^AI|^saqlash|^boshqaruv|^joy|^suv|^imkoniyat|^sektor|^xarita|^nuqta|^match|^duel|^daraxt|^harakat|^iqtisod" "godot/tests/output/$p.log" | sort | uniq -c | sort -rn | head -20; done
exit $r
