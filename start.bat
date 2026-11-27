@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8080
  py -m http.server 8080 --bind 127.0.0.1
) else (
  echo Installer Python 3, puis relancer start.bat.
  pause
)
