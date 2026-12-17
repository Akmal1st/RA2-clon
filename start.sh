#!/usr/bin/env sh
# Linux / macOS: o'yinni lokal serverda ishga tushirish
cd "$(dirname "$0")"
PORT="${1:-8080}"
if command -v node >/dev/null 2>&1; then
  ( sleep 1; (xdg-open "http://localhost:$PORT/" || open "http://localhost:$PORT/") >/dev/null 2>&1 ) &
  exec node tools/serve.mjs "$PORT"
elif command -v python3 >/dev/null 2>&1; then
  echo "Temir Bo'ron: http://localhost:$PORT/"
  exec python3 -m http.server "$PORT" --bind 127.0.0.1
else
  echo "Node.js yoki Python 3 topilmadi. index.html faylini brauzerda to'g'ridan-to'g'ri oching."
fi
