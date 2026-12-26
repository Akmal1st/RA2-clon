#!/bin/sh
# Oynasiz sinovlar (ro'yxati va darajalari: godot/tests/suites/*.gd). Loglar: godot/tests/output/*.log
#   sh tools/godot-test.sh           — KERAK: har o'zgarishdan keyin
#   sh tools/godot-test.sh toliq     — KERAK + CHUQUR: relizdan oldin, AI, xarita yoki yo'l topish o'zgarsa
#   sh tools/godot-test.sh jang harakat.saf koloniya=arctic — faqat shular
# Parallel: bir vaqtda yadrolarning yarmi, kamida 3 ta (JOBS=n bilan o'zgaradi)
cd "$(dirname "$0")/.." || exit 1
mkdir -p godot/tests/output
godot --headless --path godot --import 2>&1 | grep ERROR
# sinov faylida xato bo'lsa, shu yerda to'xtaydi (parallel qismlar behuda kutmasin)
list=$(timeout 30 godot --headless --path godot res://tests/tests.tscn -- royxat 2>&1)
if printf '%s\n' "$list" | grep -A1 "SCRIPT ERROR\|Parse Error\|Failed to load"; then echo "XATO: sinov kodi yuklanmadi"; exit 1; fi
need=$(printf '%s\n' "$list" | sed -n 's/^ROYXAT kerak \([a-z_]*\)\..*/\1/p' | sort -u)
deep=$(printf '%s\n' "$list" | sed -n 's/^ROYXAT chuqur //p' | sed '/raqib\.koloniya$/d')
for c in arctic sky port oasis fort caravan aurora geyser quake scorpion; do deep="$deep koloniya=$c"; done
case "${1:-kerak}" in
	kerak) set -- $need ;;
	toliq) set -- $deep $need ;;   # uzunlari avval: oxirida bittasini kutib qolmaslik uchun
esac
n=$(($(nproc 2>/dev/null || echo 4) / 2)); [ $n -lt 3 ] && n=3
for p in "$@"; do rm -f "godot/tests/output/$p.log"; done
printf '%s\n' "$@" | xargs -P "${JOBS:-$n}" -I{} sh -c 'timeout 300 godot --headless --path godot res://tests/tests.tscn -- "{}" > "godot/tests/output/{}.log" 2>&1 && ! grep -qE "SCRIPT ERROR|^ERROR: (Can|Index|Condition)" "godot/tests/output/{}.log" && echo "{}: OTDI" || { echo "{}: XATO"; exit 1; }'
r=$?
for p in "$@"; do
	l="godot/tests/output/$p.log"
	grep -qE "XATO|SCRIPT ERROR|^ERROR: (Can|Index|Condition)" "$l" && { echo "--- $p"; grep -E "XATO|SCRIPT ERROR|^ERROR: (Can|Index|Condition)" -A1 "$l" | head -20; }
	case $p in match=*|matrix=*) grep -E "^match|^imkoniyat" "$l" ;; esac
done
grep -hE "^SINOV" $(for p in "$@"; do echo "godot/tests/output/$p.log"; done) 2>/dev/null | awk '{n++; for (i = 1; i <= NF; i++) if ($i == "tekshiruv,") c += $(i - 1)} END {printf "jami: %d sinov, %d tekshiruv\n", n, c}'
exit $r
