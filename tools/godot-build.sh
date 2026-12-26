#!/bin/sh
# Tayyor dastur: dist/ ga Linux (.tar.gz) va Windows (.zip) arxivlarini yasaydi. O'yinchiga Godot kerak emas.
# Godot'ning rasmiy eksport shablonlari kerak (muharrirda: Editor > Manage Export Templates).
cd "$(dirname "$0")/.." || exit 1
v=$(sed -n 's/^config\/version="\(.*\)"/\1/p' godot/project.godot)
g=$(godot --version | cut -d. -f1-4)
t="${XDG_DATA_HOME:-$HOME/.local/share}/godot/export_templates/$g"
for f in linux_release.x86_64 windows_release_x86_64.exe; do
	[ -f "$t/$f" ] || { echo "XATO: eksport shabloni yo'q: $t/$f"; exit 1; }
done
rm -rf dist/linux dist/windows
mkdir -p dist/linux/TemirVodiy dist/windows/TemirVodiy
touch dist/.gdignore
godot --headless --path godot --import 2>&1 | grep ERROR
make() { # platforma, fayl
	godot --headless --path godot --export-release "$1" "$PWD/$2" > "dist/$1.log" 2>&1
	if [ ! -s "$2" ] || grep -q "ERROR" "dist/$1.log"; then echo "XATO: $1"; grep -A2 ERROR "dist/$1.log" | head -20; return 1; fi
}
# ikkalasi bitta .godot keshini ishlatadi, shuning uchun navbat bilan
make Linux dist/linux/TemirVodiy/TemirVodiy.x86_64 && make Windows dist/windows/TemirVodiy/TemirVodiy.exe || exit 1
godot --headless --path godot -s "$PWD/tools/godot-licenses.gd" -- "$PWD/dist/LITSENZIYALAR.txt" > /dev/null 2>&1
[ -s dist/LITSENZIYALAR.txt ] || { echo "XATO: litsenziyalar yozilmadi"; exit 1; }
printf 'Temir Vodiy %s\n\nÖyinni oçiş: %s\nSaqlaşlar: %s\nQoidalar va tugmalar: öyin içida, "Qöllanma" sahifasi.\n' "$v" "TemirVodiy.x86_64 faylini işga tuşiring" "~/.local/share/godot/app_userdata/Temir Vodiy" > dist/linux/TemirVodiy/OQING.txt
printf 'Temir Vodiy %s\r\n\r\nÖyinni oçiş: TemirVodiy.exe faylini ikki marta bosing.\r\nWindows "noma'"'"'lum dastur" deb ogohlantirsa: "Batafsil" (More info), keyin "Baribir işga tuşiriş" (Run anyway).\r\nSaqlaşlar: %%APPDATA%%\\Godot\\app_userdata\\Temir Vodiy\r\nQoidalar va tugmalar: öyin içida, "Qöllanma" sahifasi.\r\n' "$v" > dist/windows/TemirVodiy/OQING.txt
cp dist/LITSENZIYALAR.txt dist/linux/TemirVodiy/; cp dist/LITSENZIYALAR.txt dist/windows/TemirVodiy/
rm -f dist/TemirVodiy-*
tar -czf "dist/TemirVodiy-$v-linux.tar.gz" -C dist/linux TemirVodiy
(cd dist/windows && python3 -c 'import shutil,sys;shutil.make_archive(sys.argv[1],"zip",".","TemirVodiy")' "../TemirVodiy-$v-windows")
(cd dist && sha256sum TemirVodiy-*.* > SHA256.txt)
ls -lh dist/TemirVodiy-*.* | awk '{print $5, $9}'
