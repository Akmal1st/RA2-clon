#!/bin/sh
# Godot sinovlari: mustaqil qismlar parallel (bir vaqtda ko'pi bilan 3 ta). Loglar: godot/tests/output/*.log
cd "$(dirname "$0")/.." || exit 1
mkdir -p godot/tests/output
godot --headless --path godot --import 2>&1 | grep ERROR
[ $# -eq 0 ] && set -- campaign base control terrain points duels=0 duels=1 duels=2 ai=arctic ai=sky ai=port ai=oasis ai=fort ai=caravan
printf '%s\n' "$@" | xargs -P 3 -I{} sh -c 'timeout 300 godot --headless --path godot res://tests/tests.tscn -- "{}" > "godot/tests/output/{}.log" 2>&1 && ! grep -qE "SCRIPT ERROR|^ERROR: (Can|Index|Condition)" "godot/tests/output/{}.log" && echo "{}: OTDI" || { echo "{}: XATO"; exit 1; }'
r=$?
for p in "$@"; do grep -hE "XATO|SCRIPT ERROR|^ERROR: (Can't|Index|Condition)|^AI|^saqlash|^boshqaruv|^joy|^nuqta|^match|^duel|^harakat|^iqtisod" "godot/tests/output/$p.log" | sort | uniq -c | sort -rn | head -20; done
exit $r
