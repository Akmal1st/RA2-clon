@echo off
rem Windows: o'yinni lokal serverda ishga tushirish
cd /d "%~dp0"
set PORT=%1
if "%PORT%"=="" set PORT=8080
where node >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:%PORT%/"
  node tools\serve.mjs %PORT%
  goto :eof
)
where python >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:%PORT%/"
  python -m http.server %PORT% --bind 127.0.0.1
  goto :eof
)
echo Node.js yoki Python topilmadi. index.html faylini brauzerda oching.
pause
