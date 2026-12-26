#!/bin/sh
# "Oxirgi zavod" roligi: o'yindan yozib olinadi (1920x1080, piksellar 2 baravar) va musiqa qo'shiladi.
# sh tools/godot-video.sh [chiqish.mp4] [kadr/s, tez ko'rish uchun 10]
set -e
cd "$(dirname "$0")/.."
out=${1:-dist/temir-vodiy-rolik.mp4}
fps=${2:-60}
mkdir -p dist
tmp=$(mktemp -d "$PWD/dist/yozish.XXXXXX")   # /tmp xotirada bo'lishi mumkin: xom yozuv unga sig'maydi
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$(dirname "$out")"
# skriptda xato bo'lsa, godot yopilmay qoladi: avval tekshirib olinadi
if godot --headless --path godot --quit-after 3 res://tests/video.tscn 2>&1 | grep -A3 "SCRIPT ERROR"; then exit 1; fi
# rolik o'lchami oynadan emas, loyiha sozlamasidan olinadi: vaqtinchalik loyiha (havolalar) va o'z sozlamasi, ekran kichik bo'lsa ham 1920x1080
mkdir "$tmp/p"
for f in godot/* godot/.godot; do ln -s "$PWD/$f" "$tmp/p/"; done
printf '[display]\nwindow/size/viewport_width=1920\nwindow/size/viewport_height=1080\nwindow/size/window_width_override=960\nwindow/size/window_height_override=540\nwindow/stretch/mode="viewport"\nwindow/stretch/aspect="ignore"\n' > "$tmp/p/override.cfg"
# uch qism yonma-yon yoziladi: vaqt kadrdan hisoblangani uchun yuklama natijaga ta'sir qilmaydi
part() {
	godot --path "$tmp/p" --write-movie "$tmp/$1.avi" --fixed-fps "$fps" res://tests/video.tscn -- "$2" "$3" > "$tmp/$1.log" 2>&1
	ffmpeg -v error -y -i "$tmp/$1.avi" -vf format=yuv420p -c:v libx264 -preset fast -crf 25 -c:a pcm_s16le "$tmp/$1.mkv"
}
part 1 0 2 & a=$!
part 2 3 4 & b=$!
part 3 5 6 & c=$!
wait $a && wait $b && wait $c || { echo "XATO: yozib bo'lmadi"; tail -n 5 "$tmp"/*.log; exit 1; }
if grep -h -A4 "SCRIPT ERROR" "$tmp"/*.log | head -20 | grep .; then exit 1; fi
for i in 1 2 3; do echo "file '$tmp/$i.mkv'"; done > "$tmp/list"
ffmpeg -v error -y -f concat -safe 0 -i "$tmp/list" -c copy "$tmp/all.mkv"
len=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$tmp/all.mkv")
ffmpeg -v error -y -i "$tmp/all.mkv" -stream_loop -1 -i godot/data/sounds/music_menu.ogg -filter_complex \
	"[0:a]volume=0.55[f];[1:a]volume=0.9,afade=t=in:d=1.5[m];[f][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5,afade=t=out:st=$(echo "$len - 1.6" | bc):d=1.6[a]" \
	-map 0:v -map "[a]" -c:v copy -c:a aac -b:a 160k -ar 48000 -movflags +faststart "$out"
[ "$(ffprobe -v error -select_streams v -show_entries stream=width,height -of csv=p=0 "$out")" = 1920,1080 ] || { echo "XATO: rolik o'lchami noto'g'ri"; exit 1; }
ls -lh "$out" | awk '{print $5, $9}'
